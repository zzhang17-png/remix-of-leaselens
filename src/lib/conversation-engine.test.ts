import { describe, expect, it } from 'vitest';
import { conversationalTurn, conversationalRecommendations, emptyConversation, personalizedSearch, resolveTargets } from './conversation-engine';
import { emptyCriteria } from './apartment-search';
import { units } from './data';
const profile = { ...emptyCriteria, budget: 2300, sunlight: 'bright' as const };
describe('local conversational search', () => {
  it('keeps must-haves intact when a renter asks for cheaper options', () => {
    const criteria = { ...emptyCriteria, location: 'Downtown LA', budget: 2500, budgetBasis: 'rent' as const, beds: 1, pet: 'dogs' as const };
    const turn = conversationalTurn('Show me cheaper options', criteria, { ...emptyConversation, budgetConfirmed: true }, profile);
    expect(turn.criteria.sort).toBe('cost');
    expect(turn.criteria.budget).toBe(2500);
    expect(turn.criteria.location).toBe('Downtown LA');
    expect(turn.criteria.beds).toBe(1);
    expect(turn.criteria.pet).toBe('dogs');
    expect(turn.clarify).toBe(false);
  });
  it('extracts typed needs without a preset survey when the budget basis is explicit', () => {
    const turn = conversationalTurn('I need a one bedroom in Downtown LA under $2,500 including utilities, pet-friendly, with parking and natural sunlight.', emptyCriteria, emptyConversation, profile);
    expect(turn.criteria.location).toBe('Downtown LA');
    expect(turn.criteria.budget).toBe(2500);
    expect(turn.criteria.budgetBasis).toBe('total');
    expect(turn.criteria.beds).toBe(1);
    expect(turn.criteria.pet).toBe('pet-friendly');
    expect(turn.criteria.parking).toBe(true);
    expect(turn.criteria.sunlight).toBe('bright');
    expect(turn.clarify).toBe(false);
    const outcome = personalizedSearch(units, turn.criteria, turn.preferences);
    expect(outcome.matches).toHaveLength(0);
    expect(outcome.excluded.some(m => m.reasons.some(reason => /exceeds \$2,500 budget/.test(reason)))).toBe(true);
    const refined = conversationalTurn('Increase my budget to $3,500', turn.criteria, turn.preferences, profile);
    const results = personalizedSearch(units, refined.criteria, refined.preferences).matches;
    expect(results.length).toBeGreaterThan(0);
    expect(refined.criteria.parking).toBe(true);
    expect(refined.criteria.pet).toBe('pet-friendly');
    expect(results.every(m => m.unit.beds === 1 && m.cost.monthlyTotal <= 3500)).toBe(true);
  });
  it('asks only for missing budget basis and accepts a typed clarification', () => {
    const first = conversationalTurn('A 1BR under $2,500 with parking for my dog', emptyCriteria, emptyConversation, profile);
    expect(first.preferences.pending).toBe('budget');
    expect(first.criteria.pet).toBe('dogs');
    const answer = conversationalTurn('That includes utilities and fees', first.criteria, first.preferences, profile);
    expect(answer.preferences.budgetConfirmed).toBe(true);
    expect(answer.preferences.pending).toBe('none');
    expect(answer.criteria.budgetBasis).toBe('total');
    expect(answer.criteria.parking).toBe(true);
    expect(answer.criteria.beds).toBe(1);
  });
  it('accepts typed priority and flexibility answers in the optional classroom flow', () => {
    const initial = conversationalTurn('Find apartments near USC based on my profile', emptyCriteria, emptyConversation, profile);
    const budget = conversationalTurn('My budget is for base rent only', initial.criteria, initial.preferences, profile);
    expect(budget.criteria.budgetBasis).toBe('rent');
    const priority = conversationalTurn('A shorter commute matters most to me', budget.criteria, budget.preferences, profile);
    expect(priority.preferences.topPriority).toBe('commute');
    expect(priority.preferences.pending).toBe('flexible');
    const flexible = conversationalTurn('I can compromise on apartment size', priority.criteria, priority.preferences, profile);
    expect(flexible.preferences.flexible).toBe('size');
    expect(flexible.preferences.pending).toBe('none');
    expect(flexible.criteria.budget).toBe(2300);
  });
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
  it('asks three classroom questions sequentially and retains the $2300 total ceiling', () => {
    const first = conversationalTurn('Find apartments near USC based on my profile.', emptyCriteria, emptyConversation, profile);
    expect(first.criteria.budget).toBe(2300);
    expect(first.preferences.pending).toBe('budget');
    const budget = conversationalTurn('All-inclusive', first.criteria, first.preferences, profile);
    expect(budget.preferences.pending).toBe('priority');
    expect(budget.criteria.budgetBasis).toBe('total');
    const light = conversationalTurn('Natural sunlight', budget.criteria, budget.preferences, profile);
    expect(light.preferences.pending).toBe('flexible');
    expect(light.preferences.lightFirst).toBe(true);
    const flexible = conversationalTurn('Building amenities', light.criteria, light.preferences, profile);
    expect(flexible.preferences.pending).toBe('none');
    expect(flexible.criteria.budget).toBe(2300);
    expect(flexible.preferences.low).toEqual(['Gym', 'Pool']);
    const cards = conversationalRecommendations(units, flexible.criteria, flexible.preferences);
    expect(cards).toHaveLength(3);
    expect(cards[0]?.unit.id).toBe('olive-306');
    expect(cards[0]?.cost.monthlyTotal).toBe(2415);
    expect(cards[0]?.alternativeReasons.length).toBeGreaterThan(0);
    expect(cards.slice(1).every(m => m.cost.monthlyTotal <= 2300 && m.alternativeReasons.length === 0)).toBe(true);
    expect(conversationalTurn('Show me cheaper apartments', flexible.criteria, flexible.preferences, profile).clarify).toBe(false);
  });
  it('skips explicit initial answers in the classroom path', () => {
    const turn = conversationalTurn('Find apartments near USC based on my profile, all-inclusive. Prioritize sunlight. I do not need a gym or pool.', emptyCriteria, emptyConversation, profile);
    expect(turn.preferences.pending).toBe('none');
    expect(turn.preferences.priorityAnswered).toBe(true);
    expect(turn.preferences.flexibleAnswered).toBe(true);
  });
  it('alternative priority and flexibility chips change preferences', () => {
    const p = { ...emptyConversation, classroom: true, budgetConfirmed: true, pending: 'priority' as const };
    const space = conversationalTurn('More space', { ...profile, location: 'Near USC' }, p, profile);
    expect(space.criteria.priorities).toContain('space');
    const flexible = conversationalTurn('Apartment size', { ...space.criteria, minSize: 800 }, space.preferences, profile);
    expect(flexible.criteria.minSize).toBe(0);
    expect(flexible.preferences.flexible).toBe('size');
    const commute = conversationalTurn('Short commute', { ...profile, location: 'Near USC' }, p, profile);
    expect(commute.preferences.topPriority).toBe('commute');
    expect(commute.criteria.commuteMax).toBe(null);
    const relaxed = conversationalTurn('Commute time', commute.criteria, commute.preferences, profile);
    expect(relaxed.preferences.flexible).toBe('commute');
  });
  it('never promotes Olive Yard for unrelated searches or cheaper sorting', () => {
    const p = { ...emptyConversation, classroom: true, budgetConfirmed: true, priorityAnswered: true, flexibleAnswered: true, topPriority: 'light' as const, flexible: 'amenities' as const };
    const cheaper = conversationalRecommendations(units, { ...profile, location: 'Near USC', sort: 'cost' }, p);
    expect(cheaper.some(m => m.unit.id === 'olive-306')).toBe(false);
    const unrelated = conversationalTurn('Find apartments in Echo Park', profile, p, profile);
    expect(unrelated.preferences.classroom).toBe(false);
    expect(conversationalRecommendations(units, unrelated.criteria, unrelated.preferences).some(m => m.alternativeReasons.length > 0)).toBe(false);
  });
  it('uses Profile for the DTLA demo without introducing campus context', () => {
    const first = conversationalTurn("I'm looking for an apartment in Downtown LA that fits my lifestyle and budget.", emptyCriteria, emptyConversation, profile);
    expect(first.criteria.location).toBe('Downtown LA');
    expect(first.criteria.budget).toBe(2300);
    expect(first.criteria.lifestyle).toEqual(profile.lifestyle);
    expect(first.preferences.pending).toBe('budget');
    const budget = conversationalTurn('All-inclusive', first.criteria, first.preferences, profile);
    expect(budget.preferences.pending).toBe('priority');
    const light = conversationalTurn('Natural sunlight', budget.criteria, budget.preferences, profile);
    expect(light.preferences.pending).toBe('flexible');
    const done = conversationalTurn('Building amenities', light.criteria, light.preferences, profile);
    expect(done.preferences.pending).toBe('none');
    const cards = conversationalRecommendations(units, done.criteria, done.preferences);
    expect(cards[0]?.unit.id).toBe('olive-306');
    expect(cards[0]?.cost.monthlyTotal).toBe(2415);
    expect(cards[0]?.alternativeReasons).toContain('$2,415 known monthly total exceeds $2,300 budget');
    expect(cards.flatMap(m => m.unknowns).some(x => /usc|campus/i.test(x))).toBe(false);
  });
});