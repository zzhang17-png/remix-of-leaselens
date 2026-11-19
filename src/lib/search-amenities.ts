import type { Unit } from './types';

export const amenityPatterns = [
  { name: 'Gym', pattern: /\b(?:gym|fitness (?:center|centre|room))\b/, scope: 'building' },
  { name: 'Pool', pattern: /\b(?:pool|swimming pool)\b/, scope: 'building' },
  { name: 'Balcony', pattern: /\b(?:balcon(?:y|ies)|balcony\/patio)\b/, scope: 'apartment' },
  { name: 'In-unit laundry', pattern: /\b(?:in[- ](?:unit|home) (?:laundry|washer)|washer(?:\s+and|\s*&|\/)\s*dryer(?: in[- ](?:home|unit))?|laundry in (?:the )?(?:unit|apartment))\b/, scope: 'apartment' },
  { name: 'Air conditioning', pattern: /\b(?:air[- ]conditioning|central a\/?c|a\/?c)\b/, scope: 'apartment' },
] as const;

/** Property-wide apartment-feature advertising does not establish inclusion in a particular unit. */
export function amenityEvidence(unit: Unit, name: string): { status: 'confirmed' | 'unknown' | 'unmet'; label: string } {
  const definition = amenityPatterns.find(a => a.name.toLowerCase() === name.toLowerCase());
  const matches = (text: string) => definition ? definition.pattern.test(text.toLowerCase()) : text.toLowerCase() === name.toLowerCase();
  const entries = [...unit.features.map(text => ({ text, unitSpecific: true })), ...unit.amenities.map(text => ({ text, unitSpecific: unit.dataSource !== 'official' }))];
  const evidence = entries.find(e => matches(e.text) && !/\b(?:no|without|not available|unavailable)\b/i.test(e.text));
  if (evidence) {
    if (/select (?:homes|units|apartments)|in some/i.test(evidence.text) || definition?.scope === 'apartment' && !evidence.unitSpecific)
      return { status: 'unknown', label: `${name} advertised for the property; inclusion in unit ${unit.unit} needs confirmation` };
    return { status: 'confirmed', label: `${name}${definition ? ` (${definition.scope} amenity)` : ''}: ${evidence.text}` };
  }
  if (entries.some(e => matches(e.text) && /\b(?:no|without|not available|unavailable)\b/i.test(e.text)))
    return { status: 'unmet', label: `${name} is explicitly unavailable` };
  return { status: 'unknown', label: `${name} not listed; needs confirmation` };
}