import { describe, expect, it } from 'vitest';
import { apartmentSuggestions, discoverSuggestions, listingUncertainties } from './search-guidance';
import { emptyCriteria } from './apartment-search';
import { emptyConversation } from './conversation-engine';
import { conversationalTurn } from './conversation-engine';
import { units } from './data';

describe('useful search refinements', () => {
  it('preserves needs when asking for cheaper options', () => {
    const criteria = { ...emptyCriteria, location: 'Downtown LA', budget: 2500, beds: 1, pet: 'pet-friendly' as const };
    const turn = conversationalTurn('Show me cheaper options', criteria, { ...emptyConversation, budgetConfirmed: true }, emptyCriteria);
    expect(turn.criteria).toEqual({ ...criteria, sort: 'cost' });
    expect(turn.clarify).toBe(false);
  });
  it('only suggests adjustments that yield eligible homes without mutating criteria', () => {
    const criteria = { ...emptyCriteria, budget: 1 };
    const suggestions = apartmentSuggestions(units, criteria, emptyConversation, {});
    expect(suggestions.find(s => s.patch.budget === null)?.count).toBeGreaterThan(0);
    expect(criteria.budget).toBe(1);
    expect(suggestions.every(s => s.count > 0)).toBe(true);
  });
  it('allows explicitly removing just the budget ceiling', () => {
    const criteria = { ...emptyCriteria, budget: 2500, beds: 1, pet: 'dogs' as const };
    const turn = conversationalTurn('Remove my budget ceiling', criteria, emptyConversation, emptyCriteria);
    expect(turn.criteria).toEqual({ ...criteria, budget: null });
  });
  it('keeps unknown pet eligibility explicit', () => {
    const unit = units[0];
    if (!unit) throw new Error('Missing inventory');
    expect(listingUncertainties({ ...unit, petPolicy: 'unknown' })).toContain('Pet policy needs confirmation.');
  });
  it('uses existing manual filtering for adjustment counts', () => {
    const filters = { location: '', maxPrice: 1, priceBasis: 'rent' as const, q: '', beds: 'any', baths: 'any', minSize: 0, pets: 'any', parking: 'any', amenity: 'any', moveIn: '' };
    const suggestions = discoverSuggestions(units, filters, {});
    expect(suggestions.find(s => s.patch.maxPrice === null)?.count).toBe(units.length);
    expect(filters.maxPrice).toBe(1);
  });
});
