import type { Unit } from './types';
import { amenityEvidence } from './search-amenities';

export const AMENITY_GROUPS = ['In-unit features', 'Building amenities', 'Outdoor spaces', 'Access and security', 'Transportation and storage'] as const;

export function normalizeAmenity(label: string): string {
  if (/fitness (center|centre)|\bgym\b/i.test(label)) return 'Gym';
  if (/shared.*(laundry|washer)|laundry (room|facilities)/i.test(label)) return 'Shared laundry';
  if (/washer.*dryer|in.unit laundry/i.test(label)) return 'In-unit laundry';
  if (/private balcony|^balcony\/?patio$|^balcony$/i.test(label)) return 'Balcony';
  if (/central ac|air conditioning/i.test(label)) return 'Air conditioning';
  if (/^(swimming |courtyard )?pool$/i.test(label)) return 'Pool';
  return label;
}

export function amenityGroup(label: string): typeof AMENITY_GROUPS[number] {
  if (/parking|charging stations|bike|storage/i.test(label) && !/phone/i.test(label)) return 'Transportation and storage';
  if (/access|security|keyless|concierge|package/i.test(label)) return 'Access and security';
  if (/terrace|deck|grill|courtyard|dog run|garden/i.test(label)) return 'Outdoor spaces';
  if (/balcony|in-unit|conditioning|ceiling|cabinet|kitchen|window|fireplace|countertop|closet|renovated|downtown views|furniture/i.test(label)) return 'In-unit features';
  return 'Building amenities';
}

export function amenityOptions(source: Unit[]): string[] {
  return [...new Set(source.flatMap(unit => [...unit.amenities, ...unit.features]).map(normalizeAmenity))].sort();
}

export function discoverAmenityEvidence(unit: Unit, label: string) {
  const normalized = normalizeAmenity(label);
  if (['Gym', 'Pool', 'Balcony', 'In-unit laundry', 'Air conditioning'].includes(normalized)) return amenityEvidence(unit, normalized);
  const entries = [...unit.features.map(text => ({ text, specific: true })), ...unit.amenities.map(text => ({ text, specific: unit.dataSource !== 'official' }))];
  const found = entries.find(entry => normalizeAmenity(entry.text).toLowerCase() === normalized.toLowerCase());
  if (!found) return { status: 'unknown' as const, label: `${normalized} not listed; needs confirmation` };
  if (/\b(no|without|unavailable|not available)\b/i.test(found.text)) return { status: 'unmet' as const, label: `${normalized} unavailable` };
  if (/select (homes|units|apartments)|in some/i.test(found.text) || amenityGroup(normalized) === 'In-unit features' && !found.specific) return { status: 'unknown' as const, label: `${normalized} inclusion in this unit needs confirmation` };
  return { status: 'confirmed' as const, label: found.text };
}