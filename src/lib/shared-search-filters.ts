import type { SearchCriteria } from './apartment-search';
import type { DiscoverState } from './discover-state';

/** Presentation state is kept separate; apartment requirements have one root chat owner. */
export function criteriaFilters(c: SearchCriteria): Partial<DiscoverState> {
  return { location: c.location, maxPrice: c.budget, priceBasis: c.budgetBasis, beds: c.bedsMin ? '5+' : c.beds === null ? 'any' : String(c.beds), baths: c.baths === null ? 'any' : String(c.baths), minSize: c.minSize, pets: c.pet, parking: c.parkingChoice ?? (c.parking ? 'required' : 'any'), amenities: c.amenities, moveIn: c.moveIn, sort: c.sort };
}
export function applyFilterPatch(c: SearchCriteria, patch: Partial<DiscoverState>): SearchCriteria {
  const next = { ...c, importance: { ...c.importance } };
  if (patch.location !== undefined) next.location = patch.location;
  if (patch.maxPrice !== undefined) next.budget = patch.maxPrice;
  if (patch.priceBasis !== undefined) next.budgetBasis = patch.priceBasis;
  if (patch.beds !== undefined) { next.beds = patch.beds === 'any' ? null : patch.beds === '5+' ? 5 : Number(patch.beds); next.bedsMin = patch.beds === '5+' ? 5 : undefined; }
  if (patch.baths !== undefined) next.baths = patch.baths === 'any' ? null : Number(patch.baths);
  if (patch.minSize !== undefined) next.minSize = patch.minSize;
  if (patch.pets !== undefined && ['any','cats','dogs','both','none','pet-friendly'].includes(patch.pets)) next.pet = patch.pets as SearchCriteria['pet'];
  if (patch.parking !== undefined) { next.parkingChoice = patch.parking; next.parking = patch.parking === 'required'; }
  if (patch.amenities !== undefined) next.amenities = patch.amenities;
  if (patch.moveIn !== undefined) next.moveIn = patch.moveIn;
  if (patch.sort !== undefined) next.sort = patch.sort;
  return next;
}
