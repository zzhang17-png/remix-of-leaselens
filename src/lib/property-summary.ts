import { computeCost, defaultAssumptions, money } from './cost';
import type { CostAssumptions, Unit } from './types';

/** Listing-derived trade-offs, not independent verification or suitability guarantees. */
export function propertySummary(unit: Unit, assumptions: CostAssumptions = defaultAssumptions) {
  const cost = computeCost(unit.cost, assumptions);
  const pros = [...unit.features, `${unit.sqft} sq ft ${unit.beds === 0 ? 'studio' : `${unit.beds}-bedroom`} layout`];
  if (unit.cost.credits.length) pros.push(`Rent credits in ${unit.cost.credits.length} listed month(s): ${unit.cost.credits.map(c => `${money(c.amount)} in month ${c.month}`).join(', ')}; subject to confirmation`);
  if (!unit.obstructed) pros.push(unit.sunlightSummary);
  const cons = [unit.obstructed ? `Limited direct sunlight: ${unit.sunlightSummary}` : '', `Estimated monthly cost is ${money(cost.monthlyTotal - cost.rent)} above advertised base rent`, unit.cost.credits.length ? 'The rent concession is temporary' : '', unit.noiseNote ?? ''].filter(Boolean);
  const missing = [unit.petPolicy === 'unknown' ? 'Pet policy and applicable pet fees are unknown' : 'Confirm current pet restrictions and deposits', 'Exact utility expenses: listed utilities are an estimate, not an actual bill', unit.cost.parking === 'unknown' ? 'Parking pricing and current availability are unknown' : `Current parking availability${/waitlist|first.come/i.test(unit.parkingPolicy) ? ' and waitlist length' : ''} need confirmation; listed price is ${money(unit.cost.parking)}/month`, 'Additional lease conditions, concession eligibility and other undocumented charges'];
  const takeaway = unit.obstructed ? `Potentially suitable if you value ${unit.features.slice(0, 2).join(' and ').toLowerCase()} and interior space; less suitable if strong direct sunlight is your priority.` : `Potentially suitable if you value ${unit.sunlightSummary.toLowerCase()}; weigh the estimated cost and unverified conditions against your priorities.`;
  return { pros, cons, missing, takeaway };
}