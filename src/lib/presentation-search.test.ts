import { expect, it } from 'vitest';
import dataset from '../../data/real-dtla/pilot-buildings.json';
import { realUnitsFromDataset } from './real-data/adapter';
import { emptyCriteria } from './apartment-search';
import { conversationalTurn, conversationalRecommendations, emptyConversation, personalizedSearch } from './conversation-engine';
import { destinationRequests } from './multi-proximity';
import { resolvePlacesPayload } from './places-proximity';
import { mustHaveGaps, priorityItems, removePreference } from './search-priorities';

const units = realUnitsFromDataset(dataset);
const query = 'Find a pet-friendly, two-bedroom apartment in Downtown Los Angeles under $3,500 per month, preferably near Whole Foods.';
const previous = { ...emptyCriteria, amenities: ['Pool'], proximity: { destination: 'Vons', radiusMi: 1, mode: 'near' as const, additional: [{ destination: 'park', radiusMi: 1, mode: 'near' as const }, { destination: 'church', radiusMi: 1, mode: 'near' as const }] } };
it('replaces old standalone requirements and marks only Whole Foods as nice-to-have', () => {
  const turn = conversationalTurn(query, previous, emptyConversation, emptyCriteria);
  expect(turn.criteria).toMatchObject({ location: 'Downtown LA', beds: 2, pet: 'pet-friendly', budget: 3500, amenities: [] });
  expect(destinationRequests(turn.criteria.proximity).map(r => r.destination)).toEqual(['Whole Foods']);
  expect(priorityItems(turn.criteria).map(i => [i.key, i.importance])).toEqual([['location', 'must'], ['proximity', 'high'], ['budget', 'must'], ['beds', 'must'], ['pet', 'must']]);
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
it('keeps unknown pet policies unconfirmed and labels zero-match alternatives', () => {
  const unit = units[0]; if (!unit) throw new Error('Missing fixture');
  expect(mustHaveGaps({ ...unit, petPolicy: 'Unknown' }, { ...emptyCriteria, pet: 'pet-friendly' }).find(g => g.key === 'pet')?.status).toBe('unknown');
  const alternatives = conversationalRecommendations(units, { ...emptyCriteria, beds: 10, budget: 1 }, emptyConversation);
  expect(alternatives.length).toBeGreaterThan(0);
  expect(alternatives.every(m => m.alternativeReasons.includes('Bedroom count does not match'))).toBe(true);
});
it('removes preferences explicitly and preserves the next destination priority', () => {
  const c = { ...previous, importance: { proximity: 'must' as const, 'destination:park': 'high' as const } };
  const removed = removePreference(removePreference(c, 'amenity:Pool'), 'proximity');
  expect(removed.amenities).toEqual([]);
  expect(removed.proximity?.destination).toBe('park');
  expect(removed.importance?.['proximity']).toBe('high');
});