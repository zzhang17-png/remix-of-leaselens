import type { SearchCriteria } from './apartment-search';
import { computeCost, defaultAssumptions, money } from './cost';
import { matchesLocation } from './locations';
import { discoverAmenityEvidence as amenityEvidence } from './discover-amenities';
import type { CostAssumptions, Unit } from './types';
import { destinationRequests, joinDestinations } from './multi-proximity';
import type { ProximityAssessment } from './search-proximity';
import { petPermission, parkingPermission } from './discover-policies';

export type Importance = 'must' | 'high' | 'flexible';
export const importanceLabels: Record<Importance, string> = { must: 'Must-have', high: 'High preference', flexible: 'Nice-to-have' };
export function removePreference(c: SearchCriteria, key: string): SearchCriteria {
  const next = { ...c, importance: { ...c.importance } };
  delete next.importance[key];
  if (key === 'location') next.location = '';
  if (key === 'budget') next.budget = null;
  if (key === 'beds') { next.beds = null; delete next.bedsMin; }
  if (key === 'baths') next.baths = null;
  if (key === 'minSize') next.minSize = 0;
  if (key === 'pet') { next.pet = 'any'; next.confirmedPetsOnly = false; }
  if (key === 'parking') { next.parking = false; next.parkingChoice = 'any'; }
  if (key === 'sunlight') { next.sunlight = 'any'; next.priorities = next.priorities.filter(p => p !== 'light'); }
  if (key.startsWith('amenity:')) next.amenities = next.amenities.filter(a => a !== key.slice(8));
  if (key === 'proximity' || key.startsWith('destination:')) {
    const rules = destinationRequests(c.proximity);
    const destination = key === 'proximity' ? c.proximity?.destination : key.slice(12);
    const remaining = rules.filter(r => r.destination !== destination);
    if (key === 'proximity' && remaining[0]) {
      next.importance['proximity'] = c.importance?.[`destination:${remaining[0].destination}`] ?? 'flexible';
      delete next.importance[`destination:${remaining[0].destination}`];
    }
    next.proximity = joinDestinations(remaining);
  }
  return next;
}
export function priorityItems(c: SearchCriteria) {
  return [
    ...(c.location && !(c.proximity && /usc|campus/i.test(c.location) && /usc|campus/i.test(c.proximity.destination)) ? [{ key: 'location', label: c.location }] : []),
    ...destinationRequests(c.proximity).map((r, i) => ({ key: i === 0 ? 'proximity' : `destination:${r.destination}`, label: `${r.mode === 'closest' ? 'Closest to' : 'Near'} ${r.destination}` })),
    ...(c.budget !== null ? [{ key: 'budget', label: `Under ${money(c.budget)} ${c.budgetBasis === 'rent' ? 'rent' : 'total'}` }] : []),
    ...(c.beds !== null ? [{ key: 'beds', label: c.beds === 0 ? 'Studio' : `${c.beds} bedrooms` }] : []),
    ...(c.baths !== null ? [{ key: 'baths', label: `${c.baths}+ bathrooms` }] : []),
    ...(c.minSize ? [{ key: 'minSize', label: `${c.minSize}+ sq ft` }] : []),
    ...(c.pet !== 'any' ? [{ key: 'pet', label: c.pet }] : []),
    ...(c.parking || (c.parkingChoice && c.parkingChoice !== 'any') ? [{ key: 'parking', label: 'Parking' }] : []),
    ...c.amenities.map(name => ({ key: `amenity:${name}`, label: name })),
    ...(c.sunlight !== 'any' ? [{ key: 'sunlight', label: `${c.sunlight} sunlight (simulation)` }] : []),
  ].map(item => ({ ...item, importance: c.importance?.[item.key] ?? (item.key === 'sunlight' ? 'high' : item.key === 'proximity' || item.key.startsWith('destination:') ? 'flexible' : 'must') as Importance }));
}
export function requiredCriteria(c: SearchCriteria): SearchCriteria {
  const next = { ...c, amenities: [...c.amenities] };
  for (const item of priorityItems(c)) {
    if (item.importance === 'must') continue;
    if (item.key === 'location') next.location = '';
    if (item.key === 'proximity' || item.key.startsWith('destination:')) {
      const destination = item.key === 'proximity' ? c.proximity?.destination : item.key.slice(12);
      next.proximity = joinDestinations(destinationRequests(next.proximity).filter(r => r.destination !== destination));
    }
    if (item.key === 'budget') next.budget = null;
    if (item.key === 'beds') { next.beds = null; delete next.bedsMin; }
    if (item.key === 'baths') next.baths = null;
    if (item.key === 'minSize') next.minSize = 0;
    if (item.key === 'pet') { next.pet = 'any'; next.confirmedPetsOnly = false; }
    if (item.key === 'parking') { next.parking = false; next.parkingChoice = 'any'; }
    if (item.key.startsWith('amenity:')) next.amenities = next.amenities.filter(name => `amenity:${name}` !== item.key);
  }
  return next;
}
export function priorityEvidence(unit: Unit, c: SearchCriteria, key: string, assumptions: Record<string, CostAssumptions> = {}, proximity: ProximityAssessment | null = null): 'confirmed' | 'unmet' | 'unknown' {
  if (key === 'proximity' || key.startsWith('destination:')) {
    const destination = key === 'proximity' ? c.proximity?.destination : key.slice(12);
    return proximity?.assessments?.find(a => a.destination === destination)?.status ?? (key === 'proximity' && !proximity?.assessments ? proximity?.status : undefined) ?? 'unknown';
  }
  if (key === 'sunlight') return 'unknown';
  if (key === 'location') return /usc|campus/i.test(c.location) ? 'unknown' : matchesLocation(unit, c.location) ? 'confirmed' : 'unmet';
  if (key === 'beds') return (c.bedsMin ? unit.beds >= c.bedsMin : unit.beds === c.beds) ? 'confirmed' : 'unmet';
  if (key === 'baths') return unit.baths === null ? 'unknown' : unit.baths >= (c.baths ?? 0) ? 'confirmed' : 'unmet';
  if (key === 'minSize') return unit.sqft === null ? 'unknown' : unit.sqft >= c.minSize ? 'confirmed' : 'unmet';
  if (key === 'budget') {
    const a = assumptions[unit.id] ?? defaultAssumptions;
    const cost = computeCost(unit.cost, { ...a, parkingOn: c.parking || a.parkingOn, petOn: c.pet !== 'any' || a.petOn });
    if (unit.cost.rent === null) return 'unknown';
    const price = c.budgetBasis === 'rent' ? cost.rent : cost.monthlyTotal;
    return price > (c.budget ?? Infinity) ? 'unmet' : c.budgetBasis === 'total' && cost.unknowns.length ? 'unknown' : 'confirmed';
  }
  if (key === 'pet') {
    return petPermission(unit, c.pet);
  }
  if (key === 'parking') {
    if (c.parkingChoice) return parkingPermission(unit, c.parkingChoice);
    const p = unit.parkingPolicy.toLowerCase();
    return /no parking|not available/.test(p) ? 'unmet' : !p.trim() || /unknown|waitlist|first-come|not listed/.test(p) ? 'unknown' : 'confirmed';
  }
  if (key.startsWith('amenity:')) return amenityEvidence(unit, key.slice(8)).status;
  return 'unknown';
}
export function mustHaveGaps(unit: Unit, c: SearchCriteria, assumptions: Record<string, CostAssumptions> = {}, proximity: ProximityAssessment | null = null) {
  return priorityItems(c).filter(item => item.importance === 'must').flatMap(item => {
    const status = priorityEvidence(unit, c, item.key, assumptions, proximity);
    return status === 'confirmed' ? [] : [{ ...item, status, message: `${item.label} — ${status === 'unmet' ? 'not met' : 'unverified'}` }];
  });
}