import { expect, it } from 'vitest';
import dataset from '../../data/real-dtla/pilot-buildings.json';
import { realUnitsFromDataset } from './real-data/adapter';
import { emptyCriteria } from './apartment-search';
import { conversationalTurn, conversationalRecommendations, emptyConversation, personalizedSearch } from './conversation-engine';
import { destinationRequests } from './multi-proximity';
import { resolvePlacesPayload } from './places-proximity';
import { mustHaveGaps, priorityItems, removePreference } from './search-priorities';
import { assessDestinations } from './multi-proximity';
import { proximityCardSummary } from './search-proximity';

const units = realUnitsFromDataset(dataset);
const query = 'Find a pet-friendly, two-bedroom apartment in Downtown Los Angeles under $3,500 per month, preferably near Whole Foods.';
const previous = { ...emptyCriteria, amenities: ['Pool'], proximity: { destination: 'Vons', radiusMi: 1, mode: 'near' as const, additional: [{ destination: 'park', radiusMi: 1, mode: 'near' as const }, { destination: 'church', radiusMi: 1, mode: 'near' as const }] } };
it('replaces old standalone requirements and marks only Whole Foods as nice-to-have', () => {
  const turn = conversationalTurn(query, previous, emptyConversation, emptyCriteria);
  expect(turn.criteria).toMatchObject({ location: 'Downtown LA', beds: 2, pet: 'pet-friendly', budget: 3500, amenities: [] });
  expect(destinationRequests(turn.criteria.proximity).map(r => r.destination)).toEqual(['Whole Foods']);
  expect(priorityItems(turn.criteria).map(i => [i.key, i.importance])).toEqual([['location', 'must'], ['proximity', 'flexible'], ['budget', 'must'], ['beds', 'must'], ['pet', 'must']]);
  expect(turn.preferences.pending).toBe('budget');
});
it('preserves housing preferences through base-rent clarification and an added pool', () => {
  const first = conversationalTurn(query, previous, emptyConversation, emptyCriteria);
  const answered = conversationalTurn('Base rent only', first.criteria, first.preferences, emptyCriteria);
  const follow = conversationalTurn('also add a pool', answered.criteria, answered.preferences, emptyCriteria);
  expect(follow.criteria).toMatchObject({ budget: 3500, budgetBasis: 'rent', beds: 2, pet: 'pet-friendly', location: 'Downtown LA', amenities: ['Pool'] });
  expect(destinationRequests(follow.criteria.proximity).map(r => r.destination)).toEqual(['Whole Foods']);
});
it('does not exclude housing because Whole Foods is distant or unresolved', () => {
  const first = conversationalTurn(query, emptyCriteria, emptyConversation, emptyCriteria);
  const c = { ...first.criteria, budgetBasis: 'rent' as const };
  const housing = personalizedSearch(units, { ...c, proximity: null }, emptyConversation).matches;
  const far = resolvePlacesPayload({ places: [{ id: 'wf', displayName: { text: 'Whole Foods Market' }, formattedAddress: 'Provider fixture', location: { latitude: 34.10, longitude: -118.25 } }] }, { request: c.proximity ?? { destination: 'Whole Foods', radiusMi: 1, mode: 'near' }, location: c.location });
  const matched = personalizedSearch(units, c, emptyConversation, {}, {}, far).matches;
  expect(housing.length).toBeGreaterThan(0);
  expect(matched.map(m => m.unit.id).sort()).toEqual(housing.map(m => m.unit.id).sort());
  expect(matched.some(m => m.proximity?.status === 'unmet')).toBe(true);
  expect(personalizedSearch(units, c, emptyConversation).matches.length).toBe(housing.length);
});
it('rejects unrelated grocery stores and Whole Foods mentions using provider place identity', () => {
  const payload = { places: ['Whole Foods Market', 'Whole Foods Parking', 'Whole Foods Bakery', 'Grocery near Whole Foods', 'Vons'].map((name, i) => ({ id: String(i), displayName: { text: name }, formattedAddress: 'Provider fixture', location: { latitude: 34.045, longitude: -118.25 } })) };
  const found = resolvePlacesPayload(payload, { request: { destination: 'Whole Foods', radiusMi: 1, mode: 'near' }, location: 'Downtown LA' });
  expect(found.branches.map(b => b.name)).toEqual(['Whole Foods Market']);
  expect(found.candidates).toEqual([]);
});
it('uses exact dynamic named-chain identities without substituting a similar business', () => {
  const found = resolvePlacesPayload({ places: ['Blue Bottle Coffee', 'Coffee near Blue Bottle', 'Blue Bottle Parking'].map((name, i) => ({ id: String(i), displayName: { text: name }, formattedAddress: 'Provider fixture', location: { latitude: 34.045, longitude: -118.25 } })) }, { request: { destination: 'Blue Bottle Coffee', radiusMi: 1, mode: 'near' }, location: '' });
  expect(found.branches.map(b => b.name)).toEqual(['Blue Bottle Coffee']);
});
it('keeps unknown pet policies unconfirmed and returns no unrelated zero-match alternatives', () => {
  const unit = units[0]; if (!unit) throw new Error('Missing fixture');
  expect(mustHaveGaps({ ...unit, petPolicy: 'Unknown' }, { ...emptyCriteria, pet: 'pet-friendly' }).find(g => g.key === 'pet')?.status).toBe('unknown');
  const alternatives = conversationalRecommendations(units, { ...emptyCriteria, beds: 10, budget: 1 }, emptyConversation);
  expect(alternatives).toEqual([]);
});
it.each([['2 bedroom', 2, 'any'], ['studio', 0, 'any'], ['pet-friendly', null, 'pet-friendly']] as const)('replaces stale criteria with the short search %s', (text, beds, pet) => {
  const stale = { ...previous, budget: 500, beds: 3, pet: 'dogs' as const, location: 'Little Tokyo', parking: true };
  const turn = conversationalTurn(text, stale, { ...emptyConversation, pending: 'budget', budgetConfirmed: false, quietRequired: true }, emptyCriteria);
  expect(turn.criteria).toEqual({ ...emptyCriteria, beds, pet });
  expect(turn.preferences.pending).toBe('none');
  expect(turn.preferences.quietRequired).toBe(false);
  const results = conversationalRecommendations(units, turn.criteria, turn.preferences);
  expect(results.length).toBeGreaterThan(0);
  if (beds !== null) expect(results.every(m => m.unit.beds === beds)).toBe(true);
  expect(results.every(m => m.alternativeReasons.length === 0)).toBe(true);
});
it('keeps the entered $3,500 two-bedroom DTLA pet-friendly request through budget selection and cheaper follow-up', () => {
  const turn = conversationalTurn('Find a pet-friendly, two-bedroom apartment in Downtown Los Angeles under $3,500 per month.', previous, emptyConversation, emptyCriteria);
  expect(turn.criteria).toEqual({ ...emptyCriteria, location: 'Downtown LA', beds: 2, budget: 3500, pet: 'pet-friendly' });
  const rent = conversationalTurn('Base rent only', turn.criteria, turn.preferences, emptyCriteria);
  const cheaper = conversationalTurn('Show me cheaper options', rent.criteria, rent.preferences, emptyCriteria);
  expect(cheaper.criteria).toEqual({ ...rent.criteria, sort: 'cost' });
  const results = conversationalRecommendations(units, cheaper.criteria, cheaper.preferences);
  expect(results.length).toBeGreaterThan(0);
  expect(results.every(m => m.unit.beds === 2 && m.cost.rent <= 3500 && m.alternativeReasons.length === 0)).toBe(true);
});
it('retains an unavailable ten-bedroom requirement instead of ignoring it and returning unrelated homes', () => {
  const turn = conversationalTurn('Find a 10 bedroom apartment under $3,500 base rent only', emptyCriteria, emptyConversation, emptyCriteria);
  expect(turn.criteria.beds).toBe(10);
  expect(turn.criteria.budget).toBe(3500);
  expect(conversationalRecommendations(units, turn.criteria, turn.preferences)).toEqual([]);
});
it('removes preferences explicitly and preserves the next destination priority', () => {
  const c = { ...previous, importance: { proximity: 'must' as const, 'destination:park': 'high' as const } };
  const removed = removePreference(removePreference(c, 'amenity:Pool'), 'proximity');
  expect(removed.amenities).toEqual([]);
  expect(removed.proximity?.destination).toBe('park');
  expect(removed.importance?.['proximity']).toBe('high');
});
it('keeps destination modifiers out of apartment bedrooms and location', () => {
  const turn = conversationalTurn('Find an apartment in DTLA near Two Bedrooms Studio', emptyCriteria, emptyConversation, emptyCriteria);
  expect(turn.criteria.beds).toBeNull();
  expect(turn.criteria.location).toBe('Downtown LA');
  expect(turn.criteria.proximity?.destination).toBe('Two Bedrooms Studio');
});
it('preserves all extracted preferences through total-budget clarification', () => {
  const first = conversationalTurn(query, emptyCriteria, emptyConversation, emptyCriteria);
  const next = conversationalTurn('All-inclusive', first.criteria, first.preferences, emptyCriteria);
  expect(next.criteria).toEqual({ ...first.criteria, budgetBasis: 'total' });
  expect(next.preferences.pending).toBe('none');
  expect(next.preferences.budgetConfirmed).toBe(true);
});
it('does not substitute a single similarly named result for an unfamiliar business', () => {
  const found = resolvePlacesPayload({ places: [{ id: 'other', displayName: { text: 'Coffee near Zora Noodle Lab' }, formattedAddress: 'Test address', location: { latitude: 34.045, longitude: -118.25 } }] }, { request: { destination: 'Zora Noodle Lab', radiusMi: 1, mode: 'near' }, location: '' });
  expect(found.status).toBe('not_found');
  expect(found.branches).toEqual([]);
});
it('calculates each apartment distance to its own nearest verified branch', () => {
  const a = units[0], b = units.find(u => u.buildingId !== a?.buildingId);
  if (!a || !b || a.latitude === undefined || a.longitude === undefined || b.latitude === undefined || b.longitude === undefined) throw new Error('Missing official coordinates');
  const request = { destination: 'Whole Foods', radiusMi: 1, mode: 'near' as const };
  const found = resolvePlacesPayload({ places: [a, b].map((u, i) => ({ id: String(i), displayName: { text: 'Whole Foods Market' }, formattedAddress: 'Coordinate test fixture', location: { latitude: u.latitude, longitude: u.longitude } })) }, { request, location: 'Downtown LA' });
  expect(found.status).toBe('resolved');
  expect(found.candidates).toEqual([]);
  const aa = assessDestinations(a, request, found), bb = assessDestinations(b, request, found);
  expect('branch' in aa ? aa.branch.id : null).toBe('0');
  expect('branch' in bb ? bb.branch.id : null).toBe('1');
  expect('distanceMi' in aa ? aa.distanceMi : null).toBe(0);
  expect(proximityCardSummary(aa, 'Whole Foods')).toBe('Whole Foods Market · 0.0 miles away');
  expect(proximityCardSummary(assessDestinations(a, request, null), 'Whole Foods')).toBe('Whole Foods distance unavailable');
});
it('keeps an existing required place required when another place is preferred', () => {
  const first = conversationalTurn('Find an apartment must be near Vons', emptyCriteria, emptyConversation, emptyCriteria);
  const next = conversationalTurn('preferably near Whole Foods', first.criteria, first.preferences, emptyCriteria);
  expect(priorityItems(next.criteria).filter(i => /proximity|destination:/.test(i.key)).map(i => [i.label, i.importance])).toEqual([['Near Vons', 'must'], ['Near Whole Foods', 'flexible']]);
});
it('allows explicitly required proximity to replace a previously preferred rule', () => {
  const first = conversationalTurn(query, emptyCriteria, emptyConversation, emptyCriteria);
  const next = conversationalTurn('must be within 0.5 miles of Whole Foods', first.criteria, first.preferences, emptyCriteria);
  expect(next.criteria.importance?.['proximity']).toBe('must');
  expect(next.criteria.proximity?.radiusMi).toBe(0.5);
  const found = resolvePlacesPayload({ places: [{ id: 'far', displayName: { text: 'Whole Foods Market' }, formattedAddress: 'Coordinate fixture', location: { latitude: 34.10, longitude: -118.25 } }] }, { request: next.criteria.proximity ?? { destination: 'Whole Foods', radiusMi: .5, mode: 'near' }, location: next.criteria.location });
  expect(personalizedSearch(units, next.criteria, next.preferences, {}, {}, found).matches).toHaveLength(0);
});
it('keeps vague pet policies and incomplete monthly budgets unconfirmed', () => {
  const first = units[0]; if (!first) throw new Error('Missing fixture');
  const unit = { ...first, petPolicy: 'Contact property for pet details', cost: { ...first.cost, requiredFees: null } };
  const c = { ...emptyCriteria, pet: 'pet-friendly' as const, budget: 10000, budgetBasis: 'total' as const };
  expect(mustHaveGaps(unit, c).map(g => [g.key, g.status])).toEqual([['budget', 'unknown'], ['pet', 'unknown']]);
  const match = personalizedSearch([unit], c, emptyConversation).matches[0];
  expect(match?.reasons.some(r => r.startsWith('Pet policy:'))).toBe(false);
  expect(match?.reasons.some(r => r.includes('total-budget eligibility needs confirmation'))).toBe(true);
});
it('calculates nonzero market distances for all 66 official units while budget clarification stays pending', () => {
  const turn = conversationalTurn(query, emptyCriteria, emptyConversation, emptyCriteria);
  const request = turn.criteria.proximity;
  if (!request) throw new Error('Missing Whole Foods request');
  expect(turn.clarify).toBe(true);
  expect(turn.preferences.pending).toBe('budget');
  const found = resolvePlacesPayload({ places: [{ id: 'market', displayName: { text: 'Whole Foods Market' }, formattedAddress: '788 S Grand Ave, Los Angeles, CA 90017, USA', location: { latitude: 34.0461171, longitude: -118.25748 } }] }, { request, location: turn.criteria.location });
  expect(found.status).toBe('resolved');
  expect(found.candidates).toEqual([]);
  expect(units).toHaveLength(66);
  for (const unit of units) {
    const assessment = assessDestinations(unit, request, found);
    expect('distanceMi' in assessment && assessment.distanceMi > 0).toBe(true);
    expect('branch' in assessment ? assessment.branch.id : null).toBe('market');
  }
  const pegasus = units.find(u => u.buildingId === 'dtla-pegasus');
  if (!pegasus) throw new Error('Missing Pegasus');
  const assessment = assessDestinations(pegasus, request, found);
  expect('distanceMi' in assessment ? assessment.distanceMi : null).toBeCloseTo(0.27, 2);
  const matches = conversationalRecommendations(units, turn.criteria, turn.preferences, {}, {}, found);
  expect(matches.length).toBeGreaterThan(0);
  expect(matches.every(m => m.proximity?.assessments?.every(a => 'distanceMi' in a && Number.isFinite(a.distanceMi)))).toBe(true);
});