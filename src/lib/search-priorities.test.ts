import { describe, expect, it } from 'vitest';
import { emptyCriteria, searchApartments } from './apartment-search';
import { conversationalTurn, emptyConversation, personalizedSearch } from './conversation-engine';
import { units } from './data';
import { mustHaveGaps, requiredCriteria } from './search-priorities';

describe('editable criterion importance', () => {
  const base = units[0];
  if (!base) throw new Error('Listing fixture missing');
  const two = { ...base, id: 'two', beds: 2 };
  const one = { ...base, id: 'one', beds: 1 };
  it('must-have bedrooms exclude known violations', () => {
    expect(searchApartments([one,two], { ...emptyCriteria, beds: 2, importance: { beds: 'must' } }).matches.map(m => m.unit.id)).toEqual(['two']);
  });
  it('high-priority bedrooms allow alternatives and rank the requested count first', () => {
    const matches = personalizedSearch([one,two], { ...emptyCriteria, beds: 2, importance: { beds: 'high' } }, emptyConversation).matches;
    expect(matches.map(m => m.unit.id)).toEqual(['two','one']);
    expect(matches.map(m => m.score)).toEqual([100,0]);
  });
  it('nice-to-have preferences rank without filtering', () => {
    const matches = personalizedSearch([one,two], { ...emptyCriteria, beds: 2, importance: { beds: 'flexible' } }, emptyConversation).matches;
    expect(matches).toHaveLength(2);
    expect(matches.map(m => m.score)).toEqual([100,0]);
  });
  it('unknown USC must-have remains unverified instead of confirmed', () => {
    expect(mustHaveGaps(two, { ...emptyCriteria, beds: 2, location: 'Near USC', importance: { proximity: 'must' }, proximity: { destination: 'USC', radiusMi: 1, mode: 'near' } }).map(gap => gap.status)).toEqual(['unknown']);
  });
  it('softening one criterion preserves unrelated must-haves', () => {
    const c = requiredCriteria({ ...emptyCriteria, beds: 2, budget: 2500, pet: 'dogs', amenities: ['Gym','Pool'], importance: { 'amenity:Gym': 'flexible' } });
    expect(c).toMatchObject({ beds: 2, budget: 2500, pet: 'dogs', amenities: ['Pool'] });
  });
  it('edited requests preserve preferences except explicit changes and removals', () => {
    const first = { ...emptyCriteria, beds: 2, budget: 2500, parking: true, amenities: ['Gym'] };
    const next = conversationalTurn('1 bedroom, remove budget, drop gym', first, emptyConversation, emptyCriteria).criteria;
    expect(next).toMatchObject({ beds: 1, budget: null, parking: true, amenities: [] });
  });
});