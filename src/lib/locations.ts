import type { Unit } from './types';

export const LOCATION_OPTIONS = ['Downtown Los Angeles (DTLA)', 'Arts District', 'Little Tokyo', 'South Park', 'Financial District'] as const;
export type LocationChoice = typeof LOCATION_OPTIONS[number];
export const DTLA_LOCATION = LOCATION_OPTIONS[0];

/** Address-based review, not operator search buckets. Ambiguous boundaries stay DTLA-only.
 * Official addresses and source descriptions remain untouched in pilot-buildings.json.
 */
export const BUILDING_AREAS: Readonly<Record<string, { area: LocationChoice | null; address: string; evidence: string }>> = {
  'dtla-ava-arts-district': { area: 'Arts District', address: '1540 E. Industrial Street', evidence: 'Official address east of Alameda; recorded Arts District boundary evidence.' },
  'dtla-ava-little-tokyo': { area: 'Little Tokyo', address: '236 S. Los Angeles St', evidence: 'Official address and recorded official Little Tokyo description.' },
  'dtla-sakura-crossing': { area: 'Little Tokyo', address: '235 South San Pedro Street', evidence: 'Official address and recorded official Little Tokyo description.' },
  'dtla-artisan-on-2nd': { area: null, address: '601 E. 2nd Street', evidence: 'Official page describes the juncture of Arts District and Little Tokyo; boundary ambiguous.' },
  'dtla-milano-lofts': { area: 'Financial District', address: '609 S. Grand Ave', evidence: 'Official address and recorded official Financial District description.' },
  'dtla-pegasus': { area: 'Financial District', address: '612 S. Flower Street', evidence: 'Official address and recorded official Financial District description.' },
  'dtla-stoa': { area: null, address: '222 S Main St', evidence: 'Main Street boundary not independently confirmed; official page currently unavailable.' },
  'dtla-717-olympic': { area: 'South Park', address: '717 W Olympic Blvd', evidence: 'Verified official address; official page South Park description checked 2026-11-17.' },
  'dtla-amp-lofts': { area: 'Arts District', address: '695 S Santa Fe Ave', evidence: 'Official address east of Alameda; recorded Arts District boundary evidence.' },
  'dtla-aliso': { area: 'Arts District', address: '950 E 3rd St', evidence: 'Official address east of Alameda; property overview explicitly says Arts District, checked 2026-11-17.' },
  'dtla-alloy': { area: 'Arts District', address: '525 S Santa Fe Ave', evidence: 'Official address east of Alameda; recorded Arts District boundary evidence.' },
  'dtla-the-eden': { area: 'South Park', address: '1340 S Hill St', evidence: 'Official address; property overview explicitly says South Park, checked 2026-11-17.' },
  'dtla-thea-at-metropolis': { area: null, address: '1000 W 8th St', evidence: 'South Park appears only in a generic operator map section; precise neighborhood boundary unconfirmed.' },
  'dtla-garey-building': { area: 'Arts District', address: '905 E 2nd St', evidence: 'Official address east of Alameda; recorded Arts District boundary evidence.' },
  'dtla-circa-la': { area: 'South Park', address: '1200 S Figueroa', evidence: 'Official address and recorded property-specific South Park description.' },
};

export function locationChoice(value: string): LocationChoice | null {
  const clean = value.trim().toLowerCase();
  if (/^(dtla|downtown( los angeles| la)?( \(dtla\))?|los angeles|la)$/.test(clean)) return DTLA_LOCATION;
  return LOCATION_OPTIONS.find(x => x.toLowerCase() === clean) ?? null;
}

export function onboardingLocation(value: string): LocationChoice {
  return locationChoice(value) ?? DTLA_LOCATION;
}

export function matchesLocation(unit: Unit, value: string): boolean {
  if (!value.trim()) return true;
  const choice = locationChoice(value);
  if (choice === DTLA_LOCATION) return true;
  if (choice && unit.buildingId) return BUILDING_AREAS[unit.buildingId]?.area === choice;
  if (choice) return unit.neighborhood.toLowerCase() === choice.toLowerCase();
  return `${unit.building} ${unit.neighborhood} ${unit.unit}`.toLowerCase().includes(value.trim().toLowerCase());
}