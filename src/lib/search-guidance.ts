import { filterDiscoverUnits, type DiscoverFilters } from './discover-filter';
import { personalizedSearch, type ConversationPreferences } from './conversation-engine';
import type { SearchCriteria } from './apartment-search';
import type { CostAssumptions, Unit } from './types';

export function listingUncertainties(unit: Unit): string[] {
  return [
    unit.petPolicy === 'unknown' ? 'Pet policy needs confirmation.' : '',
    /unknown|not listed|waitlist|first-come/i.test(unit.parkingPolicy) ? 'Parking availability needs confirmation.' : '',
    unit.cost.rent === null ? 'Rent needs confirmation.' : '',
    unit.baths === null ? 'Bathroom count not listed.' : '',
    unit.sqft === null ? 'Floor area not listed.' : '',
  ].filter(Boolean);
}

/** Count eligible rows after changing one preference; never change the actual search. */
export function discoverSuggestions(source: Unit[], filters: DiscoverFilters, assumptions: Record<string, CostAssumptions>) {
  const changes: { label: string; patch: Partial<DiscoverFilters> }[] = [
    { label: 'Remove the budget ceiling', patch: { maxPrice: null } },
    { label: 'Try any bedroom count', patch: { beds: 'any' } },
    { label: 'Include unconfirmed pet policies', patch: { pets: 'any' } },
    { label: 'Broaden the location', patch: { location: '', q: '' } },
    { label: 'Remove the required amenity', patch: { amenity: 'any' } },
    { label: 'Make parking optional', patch: { parking: 'any' } },
  ];
  return changes.map(change => ({ ...change, count: filterDiscoverUnits(source, { ...filters, ...change.patch }, assumptions).length })).filter(change => change.count > 0);
}

export function apartmentSuggestions(source: Unit[], criteria: SearchCriteria, preferences: ConversationPreferences, assumptions: Record<string, CostAssumptions>) {
  const changes = [
    { label: 'Remove the budget ceiling', prompt: 'Remove my budget ceiling', patch: { budget: null } },
    { label: 'Try any bedroom count', prompt: 'Show any bedroom count', patch: { beds: null } },
    { label: 'Broaden the location', prompt: 'Search anywhere in Downtown LA', patch: { location: 'Downtown LA' } },
    { label: 'Make parking optional', prompt: "I don't need parking", patch: { parking: false } },
  ];
  return changes.map(change => ({ ...change, count: personalizedSearch(source, { ...criteria, ...change.patch }, preferences, assumptions).matches.length })).filter(change => change.count > 0);
}