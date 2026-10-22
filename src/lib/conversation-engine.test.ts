import { describe, expect, it } from 'vitest';
import { conversationalTurn, emptyConversation, personalizedSearch, resolveTargets } from './conversation-engine';
import { emptyCriteria } from './apartment-search';
import { units } from './data';
const profile = { ...emptyCriteria, budget: 2300, sunlight: 'bright' as const };
describe('local conversational search', () => {
  it('reuses a $2300 profile and asks for budget basis once', () => {
    const first = conversationalTurn("I'm looking for an apartment near USC that fits my current profile.", emptyCriteria, emptyConversation, profile);
    expect(first.criteria.budget).toBe(2300);
    expect(first.criteria.location).toBe('Near USC');
    expect(first.clarify).toBe(true);
    const answer = conversationalTurn('All-inclusive', first.criteria, first.preferences, profile);
    expect(answer.criteria.budgetBasis).toBe('total');
    expect(answer.preferences.budgetConfirmed).toBe(true);
    expect(conversationalTurn('Show cheaper options', answer.criteria, answer.preferences, profile).clarify).toBe(false);
  });
  it('rent-only and all-inclusive change eligible homes without changing $2300', () => {
    const initial = conversationalTurn('Match my profile near USC', emptyCriteria, emptyConversation, profile);
    const total = conversationalTurn('All-inclusive', initial.criteria, initial.preferences, profile);
    const rent = conversationalTurn('Rent only', initial.criteria, initial.preferences, profile);
    const totalMatches = personalizedSearch(units, total.criteria, total.preferences).matches;
    const rentMatches = personalizedSearch(units, rent.criteria, rent.preferences).matches;
    expect(totalMatches.length).toBe(4);
    expect(rentMatches.length).toBe(6);
    expect(totalMatches.every(m => m.cost.monthlyTotal <= 2300)).toBe(true);
    expect(rentMatches.every(m => m.cost.rent <= 2300)).toBe(true);
  });
  it('not sure uses the safer total ceiling', () => {
    const turn = conversationalTurn('Not sure yet', profile, { ...emptyConversation, pending: 'budget' }, profile);
    expect(turn.criteria.budgetBasis).toBe('total');
    expect(turn.preferences.budgetConfirmed).toBe(true);
  });
  it('sunlight priority preserves unrelated constraints and changes ranking', () => {
    const c = { ...profile, budget: 2500, pet: 'cats' as const, parking: true };
    const turn = conversationalTurn('Actually, I care more about sunlight than commute time.', c, { ...emptyConversation, budgetConfirmed: true }, profile);
    expect(turn.preferences.lightFirst).toBe(true);
    expect(turn.criteria.budget).toBe(2500);
    expect(turn.criteria.pet).toBe('cats');
    expect(turn.criteria.parking).toBe(true);
    const before = personalizedSearch(units, profile, emptyConversation).matches;
    const after = personalizedSearch(units, profile, { ...emptyConversation, lightFirst: true }).matches;
    expect(after.map(m => m.score)).not.toEqual(before.map(m => m.score));
  });
  it('removes low-priority gym and pool while requiring balcony', () => {
    const turn = conversationalTurn("I don't need a gym, but I really want a balcony.", { ...profile, amenities: ['Gym'] }, { ...emptyConversation, budgetConfirmed: true }, profile);
    expect(turn.criteria.amenities).toEqual(['Balcony']);
    expect(turn.preferences.low).toContain('Gym');
    const pool = conversationalTurn("I don't really care about having a gym or pool.", profile, emptyConversation, profile);
    expect(pool.preferences.low).toEqual(['Gym', 'Pool']);
  });
  it('never uses demo workplace commute as a USC time', () => {
    const outcome = personalizedSearch(units, { ...profile, location: 'Near USC', commuteMax: 20 }, emptyConversation);
    expect(outcome.matches.length).toBeGreaterThan(0);
    expect(outcome.matches.every(m => m.unknowns.some(x => x.includes('USC')))).toBe(true);
    expect(outcome.matches.flatMap(m => m.reasons).some(x => /minute.*commute/.test(x))).toBe(false);
  });
  it('retains an under-20-minute USC request as unverified rather than a routing filter', () => {
    const turn = conversationalTurn('I need a commute to USC under 20 minutes', profile, emptyConversation, profile);
    expect(turn.criteria.lifestyle).toContain('Requested commute under 20 minutes · unverified');
    expect(turn.criteria.commuteMax).toBe(null);
  });
  it('resolves second and first-two actions by latest displayed order', () => {
    const ids = ['metroline-303', 'spring-studios-209', 'echo-courtyard-108'];
    expect(resolveTargets('Save the second apartment', ids, units)).toEqual(['spring-studios-209']);
    expect(resolveTargets('Compare the first two', ids, units)).toEqual(ids.slice(0, 2));
  });
  it('updates the budget to $2500 and retains sunlight', () => {
    const turn = conversationalTurn('What if I increase my budget to $2,500?', profile, { ...emptyConversation, budgetConfirmed: true }, profile);
    expect(turn.criteria.budget).toBe(2500);
    expect(turn.criteria.sunlight).toBe('bright');
  });
});