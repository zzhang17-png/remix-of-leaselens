import { z } from 'zod';
import { proximitySchema, assessProximity, proximityLimitation, type ProximityRequest, type ProximityResolution, type ProximityAssessment } from './search-proximity';
import type { Unit } from './types';

export const MAX_DESTINATIONS = 8;
export const destinationRuleSchema = proximitySchema.omit({ additional: true });
export type DestinationRule = z.infer<typeof destinationRuleSchema>;
export function destinationRequests(request: ProximityRequest | null): DestinationRule[] {
  if (!request) return [];
  const { additional, ...first } = request;
  return [first, ...(additional ?? [])];
}
export function destinationKey(destination: string) {
  return destination.toLowerCase().replace(/[^a-z0-9]/g, '');
}
export function joinDestinations(requests: DestinationRule[]): ProximityRequest | null {
  const [first, ...additional] = requests;
  return first ? { ...first, ...(additional.length ? { additional } : {}) } : null;
}
export function destinationResolution(resolution: ProximityResolution | null, destination: string): ProximityResolution | null {
  return [resolution, ...(resolution?.additional ?? [])].find(r => r && destinationKey(r.destination) === destinationKey(destination)) ?? null;
}
export function proximityRank(assessment: ProximityAssessment | null) {
  const all = assessment?.assessments ?? (assessment ? [assessment] : []);
  const distances = all.map(a => a.status !== 'unknown' && 'distanceMi' in a ? a.distanceMi : Infinity);
  // Worst normalized distance leads; an excellent single destination cannot conceal a poor other one.
  return { worst: Math.max(0, ...all.map((a, i) => (distances[i] ?? Infinity) / (a.radiusMi ?? 1))), mean: distances.length ? distances.reduce((s, d) => s + d, 0) / distances.length : Infinity };
}
export function compareProximity(a: ProximityAssessment | null, b: ProximityAssessment | null) {
  const x = proximityRank(a), y = proximityRank(b);
  return x.worst - y.worst || x.mean - y.mean;
}

export function assessDestinations(unit: Unit, request: ProximityRequest, resolution: ProximityResolution | null): ProximityAssessment {
  const assessments = destinationRequests(request).map(rule => {
    const found = destinationResolution(resolution, rule.destination);
    const result = assessProximity(unit, rule, found?.status === 'resolved' ? found.branches : []);
    return { ...result, destination: rule.destination, radiusMi: rule.radiusMi, label: result.status === 'unknown' && found?.status !== 'resolved' ? proximityLimitation(rule, found) : result.label };
  });
  const first = assessments[0];
  if (!first) return { status: 'unknown', label: 'No destinations resolved', assessments };
  const status = assessments.some(a => a.status === 'unmet') ? 'unmet' : assessments.some(a => a.status === 'unknown') ? 'unknown' : 'confirmed';
  const label = assessments.map(a => a.label).join('; ');
  if (status === 'unknown') return { status, label, assessments };
  const known = assessments.find(a => 'branch' in a && 'distanceMi' in a);
  return known && 'branch' in known && 'distanceMi' in known ? { ...known, status, label, assessments } : { status: 'unknown', label, assessments };
}

const apartmentRequirement = /^(?:pet[- ]friendly|pets? allowed|cats? allowed|dogs? allowed|(?:\d+|one|two|three)[- ]?(?:bedrooms?|beds?)|parking|in[- ]unit (?:laundry|washer|dryer)|balcony|air conditioning)(?:\s+apartments?)?$/i;
const nearbyClause = /\b(?:near|close\s+to|closer\s+to|closest\s+to|nearest\s+to|within\s+(?:\d+(?:\.\d+)?|half(?:\s+a)?)\s*(?:miles?|mi|km|kilometers?|minutes?|mins?)\s+(?:(?:walking|driving|by transit|biking)\s+)?of)\s+(.+)/i;
const clauseBoundary = /\s+(?:with|under|within|for under|including|based on|that fits|in\s+(?:dtla|downtown\s+(?:la|los angeles)|little tokyo|arts district|south park|financial district))\b/i;
const cleanRequirement = (phrase: string) => phrase.replace(/^(?:a|an|the)\s+/i, '').replace(/[.!?,]+$/, '').trim();

/** Destination modifiers belong to the place, not the apartment (e.g. pet-friendly café). */
export function apartmentRequirementText(text: string) {
  const match = text.match(nearbyClause);
  if (!match || match.index === undefined) return text;
  const tail = match[1] ?? '';
  const clause = tail.split(clauseBoundary)[0] ?? '';
  const requirements = clause.split(/\s*(?:\band\b|\bas well as\b|\bplus\b|,)\s*/i).map(cleanRequirement).filter(p => apartmentRequirement.test(p));
  const start = match.index + match[0].length - tail.length;
  return `${text.slice(0, match.index)} ${requirements.join(' and ')} ${text.slice(start + clause.length)}`;
}

/** Capture places only in explicit nearby clauses; bare apartment features never become Places queries. */
export function extractDestinations(text: string, current: ProximityRequest | null): ProximityRequest | null {
  const old = destinationRequests(current);
  const match = text.match(nearbyClause);
  const distance = text.match(/\b(?:within|radius(?:\s+of)?|under)\s+(\d+(?:\.\d+)?|half(?:\s+a)?)\s*(miles?|mi\b|km\b|kilometers?)/i);
  const radius = distance ? (/half/i.test(distance[1] ?? '') ? .5 : Number(distance[1])) * (/^k/i.test(distance[2] ?? '') ? .621371 : 1) : undefined;
  const minutes = text.match(/(?:within|under|less than)\s+(\d+)\s*(?:minutes?|mins?)\b/i);
  const travelMode = /walk(?:ing)?/i.test(text) ? 'WALK' : /driv(?:e|ing)/i.test(text) ? 'DRIVE' : /transit|metro ride/i.test(text) ? 'TRANSIT' : /bik(?:e|ing)|cycl/i.test(text) ? 'BICYCLE' : undefined;
  if (!match) return joinDestinations(old.map(rule => ({ ...rule, ...(radius !== undefined ? { radiusMi: radius, mode: 'near' as const } : {}), ...(minutes ? { maxMinutes: Number(minutes[1]), travelMode } : {}) })));
  const clause = ((match[1] ?? '').split(clauseBoundary)[0] ?? '').replace(/[.!?]+$/, '').trim();
  const phrases = clause.split(/\s*(?:\band\b|\bas well as\b|\bplus\b)\s*/i).flatMap(part => {
    const clean = part.replace(/[,\s]+$/, '').trim();
    // A comma-delimited full address stays intact even when another destination follows it.
    return /^(?:my office at\s+)?\d+\s|\bat\s+\d+/i.test(clean) ? [clean] : clean.split(/,\s*/);
  }).filter(Boolean);
  let next = old.length && !/\b(?:instead|replace|new search|start over)\b/i.test(text) ? [...old] : [];
  for (const phrase of phrases) {
    const destination = phrase.replace(/^(?:near|close to)\s+/i, '').replace(/^(?:a|an|the)\s+/i, '').replace(/^my office at\s+/i, '').trim();
    if (!destination || apartmentRequirement.test(destination)) continue;
    const key = destinationKey(destination);
    const existing = old.find(r => destinationKey(r.destination) === key);
    const kind = /^\d+\s|\bat\s+\d+/i.test(destination) ? 'specific' : /^(?:a|an)\s/i.test(phrase) ? 'multiple' : existing?.kind;
    const rule = destinationRuleSchema.parse({ destination, radiusMi: radius ?? existing?.radiusMi ?? 1, mode: /\b(?:closer|closest|nearest)\s+to/i.test(text) ? 'closest' : 'near', ...(kind ? { kind } : {}), ...(minutes ? { maxMinutes: Number(minutes[1]), travelMode } : {}) });
    const index = next.findIndex(r => destinationKey(r.destination) === key);
    if (index >= 0) next[index] = rule; else next.push(rule);
  }
  if (next.length > MAX_DESTINATIONS) throw new Error('Search supports up to eight nearby destinations. Remove a destination before adding another.');
  return joinDestinations(next);
}