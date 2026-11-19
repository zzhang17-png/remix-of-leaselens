import { computeCost, defaultAssumptions, money } from './cost';
import { searchApartments, type SearchCriteria } from './apartment-search';
import { matchesLocation } from './locations';
import type { CostAssumptions, Unit } from './types';
import { amenityEvidence } from './search-amenities';
import { assessProximity, type ProximityResolution } from './search-proximity';
import { destinationRequests, destinationResolution, joinDestinations } from './multi-proximity';

export interface PreferenceStatus { confirmed: string[]; unmet: string[]; needsConfirmation: string[] }

/** Missing facts are never counted as confirmed. */
export function preferenceStatus(unit: Unit, c: SearchCriteria, assumptions: Record<string, CostAssumptions> = {}): PreferenceStatus {
  const s: PreferenceStatus = { confirmed: [], unmet: [], needsConfirmation: [] };
  const a = assumptions[unit.id] ?? defaultAssumptions;
  const cost = computeCost(unit.cost, { ...a, parkingOn: c.parking || a.parkingOn, petOn: c.pet !== 'any' || a.petOn });
  if (c.location.trim()) (matchesLocation(unit, c.location) ? s.confirmed : s.unmet).push(matchesLocation(unit, c.location) ? `In ${c.location}` : `Outside ${c.location}`);
  if (c.budget !== null) {
    const price = c.budgetBasis === 'rent' ? cost.rent : cost.monthlyTotal;
    const label = c.budgetBasis === 'rent' ? 'rent' : 'known monthly total';
    if (price > c.budget) s.unmet.push(`${money(price)} ${label} is over ${money(c.budget)}`);
    else { s.confirmed.push(`${money(price)} ${label} within ${money(c.budget)}`); if (c.budgetBasis === 'total' && cost.unknowns.length) s.needsConfirmation.push(`Some fees not listed (${cost.unknowns.join(', ')})`); }
  }
  if (c.beds !== null) (unit.beds === c.beds ? s.confirmed : s.unmet).push(unit.beds === c.beds ? `${c.beds === 0 ? 'Studio' : `${c.beds} bedroom`}` : `${unit.beds === 0 ? 'Studio' : `${unit.beds} bedroom`}, not ${c.beds === 0 ? 'studio' : `${c.beds} bedroom`}`);
  if (c.pet !== 'any') {
    const p = unit.petPolicy.toLowerCase();
    if (!p.trim() || p === 'unknown') s.needsConfirmation.push('Pet policy needs confirmation');
    else if (/no pets|not allowed/.test(p) || (c.pet === 'dogs' && /cats only|no dogs/.test(p)) || (c.pet === 'cats' && /dogs only|no cats/.test(p))) s.unmet.push(`Pets: ${unit.petPolicy}`);
    else s.confirmed.push(`Pets: ${unit.petPolicy}`);
  }
  if (c.parking) {
    const p = unit.parkingPolicy.toLowerCase();
    if (/no parking|not available/.test(p)) s.unmet.push('No parking available');
    else if (!p.trim() || /waitlist|first-come|unknown|not listed/.test(p)) s.needsConfirmation.push('Parking needs confirmation');
    else s.confirmed.push(`Parking: ${unit.parkingPolicy}`);
  }
  for (const name of c.amenities) {
    const evidence = amenityEvidence(unit, name);
    s[evidence.status === 'confirmed' ? 'confirmed' : evidence.status === 'unmet' ? 'unmet' : 'needsConfirmation'].push(evidence.label);
  }
  if (c.proximity) s.needsConfirmation.push(assessProximity(unit, c.proximity, []).label);
  return s;
}

export type Adjustment = { key: string; label: string; reason: string; count: number; apply: (c: SearchCriteria) => SearchCriteria };

/** Suggests one relaxation per active preference, only when relaxing it alone would surface listings. */
export function zeroMatchAdjustments(source: Unit[], c: SearchCriteria, assumptions: Record<string, CostAssumptions> = {}, proximityResolution: ProximityResolution | null = null): Adjustment[] {
  const count = (x: SearchCriteria) => searchApartments(source, x, assumptions, {}, proximityResolution).matches.length;
  const out: Adjustment[] = [];
  if (c.budget !== null) {
    const without = searchApartments(source, { ...c, budget: null }, assumptions, {}, proximityResolution).matches;
    if (without.length) {
      const min = Math.ceil(Math.min(...without.map(m => c.budgetBasis === 'rent' ? m.cost.rent : m.cost.monthlyTotal)) / 50) * 50;
      out.push({ key: 'budget', label: `Increase budget to ${money(min)}`, reason: `Your ${money(c.budget)} budget is below every listing that meets your other preferences.`, count: count({ ...c, budget: min }), apply: x => ({ ...x, budget: min }) });
    }
  }
  for (const rule of destinationRequests(c.proximity)) {
    if (destinationResolution(proximityResolution, rule.destination)?.status !== 'resolved' || rule.mode !== 'near' || rule.maxMinutes) continue;
    const nextRadius = Math.min(100, Math.max(1, rule.radiusMi * 2));
    const apply = (x: SearchCriteria): SearchCriteria => ({ ...x, proximity: joinDestinations(destinationRequests(x.proximity).map(r => r.destination === rule.destination ? { ...r, radiusMi: nextRadius } : r)) });
    const n = count(apply(c));
    if (n && nextRadius > rule.radiusMi) out.push({ key: `proximity:${rule.destination}`, label: `Increase ${rule.destination} radius to ${nextRadius} miles`, reason: `The ${rule.radiusMi}-mile limit to ${rule.destination} prevents matches; all other destinations and requirements stay unchanged.`, count: n, apply });
  }
  if (c.location.trim()) { const n = count({ ...c, location: '' }); if (n) out.push({ key: 'location', label: 'Expand to all of Downtown LA', reason: `No listings in ${c.location} meet your other preferences.`, count: n, apply: x => ({ ...x, location: '' }) }); }
  if (c.beds !== null) { const n = count({ ...c, beds: null }); if (n) out.push({ key: 'beds', label: 'Allow any bedroom count', reason: `No ${c.beds === 0 ? 'studio' : `${c.beds}-bedroom`} listing meets your other preferences.`, count: n, apply: x => ({ ...x, beds: null }) }); }
  if (c.pet !== 'any') { const n = count({ ...c, pet: 'any', confirmedPetsOnly: false }); if (n) out.push({ key: 'pet', label: 'Include listings without a confirmed pet policy', reason: 'Pet rules limit the remaining listings.', count: n, apply: x => ({ ...x, pet: 'any', confirmedPetsOnly: false }) }); }
  if (c.parking) { const n = count({ ...c, parking: false }); if (n) out.push({ key: 'parking', label: 'Drop the parking requirement', reason: 'Parking availability limits the remaining listings.', count: n, apply: x => ({ ...x, parking: false }) }); }
  return out;
}
