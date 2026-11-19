import { z } from 'zod';
import type { Unit } from './types';

const destinationSchema = z.object({
  destination: z.string().trim().min(1).max(200),
  radiusMi: z.number().positive().max(100).default(1),
  mode: z.enum(['near', 'closest']).default('near'),
  kind: z.enum(['auto', 'specific', 'multiple']).optional(),
  travelMode: z.enum(['WALK', 'DRIVE', 'TRANSIT', 'BICYCLE']).optional(),
  maxMinutes: z.number().positive().max(240).optional(),
});
export const proximitySchema = destinationSchema.extend({ additional: z.array(destinationSchema).max(7).optional() });
export type ProximityRequest = z.infer<typeof proximitySchema>;
export const placeBranchSchema = z.object({
  id: z.string().min(1).max(300),
  name: z.string().min(1).max(300),
  address: z.string().min(1).max(500),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
});
export type PlaceBranch = z.infer<typeof placeBranchSchema>;
const resolutionSchema = z.object({
  status: z.enum(['resolved', 'ambiguous', 'not_found', 'failed']),
  destination: z.string().max(200),
  location: z.string().max(200),
  areaLabel: z.string().max(200),
  branches: z.array(placeBranchSchema).max(20).default([]),
  candidates: z.array(placeBranchSchema).max(5).default([]),
  message: z.string().max(1200),
});
export const proximityResolutionSchema = resolutionSchema.extend({ additional: z.array(resolutionSchema).max(7).optional() });
export type ProximityResolution = z.infer<typeof proximityResolutionSchema>;
export type DestinationAssessment = ReturnType<typeof assessProximity> & { destination?: string; radiusMi?: number };
export type ProximityAssessment = DestinationAssessment & { assessments?: DestinationAssessment[] };

/** Card summaries only expose distances computed from verified coordinate evidence. */
export function proximityCardSummary(assessment: DestinationAssessment, destination: string) {
  if ('branch' in assessment && 'distanceMi' in assessment && Number.isFinite(assessment.distanceMi)) {
    return `${assessment.branch.name} · ${assessment.distanceMi.toFixed(1)} miles away · straight-line distance`;
  }
  return `${destination} distance unavailable`;
}

const DISTANCE = String.raw`(\d+(?:\.\d+)?|half(?:\s+a)?|a\s+half)`;
const UNITS = String.raw`(miles?|mi\b|kilometers?|km\b)`;
const DESTINATION_END = String.raw`(?=\s+(?:with|under|for under|including|based on|that fits|within|in\s+(?:dtla|downtown\s+(?:la|los angeles)|little tokyo|arts district|south park|financial district))\b|\s+and\s+(?:a\s+|an\s+)?(?:gym|pool|parking|balcony)\b|[,.!?]|$)`;

function distanceMiles(value: string, unit: string) {
  const amount = /^(?:half|a\s+half)/i.test(value.trim()) ? 0.5 : Number(value);
  return amount * (/^k/i.test(unit) ? 0.621371 : 1);
}

export function extractProximity(text: string, current: ProximityRequest | null): ProximityRequest | null {
  const radius = text.match(new RegExp(`\\b(?:within|radius(?:\\s+of|\\s+to)?|under)\\s+${DISTANCE}\\s*${UNITS}`, 'i'));
  const nearTarget = text.match(new RegExp(`\\b(?:near|close\\s+to|closest\\s+to|nearest\\s+to)\\s+(?:a\\s+|an\\s+|the\\s+)?(.+?)${DESTINATION_END}`, 'i'));
  const withinTarget = text.match(new RegExp(`\\bwithin\\s+${DISTANCE}\\s*(?:miles?|mi|kilometers?|km)\\s+of\\s+(.+?)${DESTINATION_END}`, 'i'));
  const target = nearTarget ?? withinTarget;
  const destination = (nearTarget?.[1] ?? withinTarget?.[2])?.trim().replace(/[,.]+$/, '') ?? current?.destination;
  if (!destination) return null;
  const closest = /\b(?:closest|nearest)\s+to\b/i.test(text);
  const explicitNear = Boolean(target && /\bnear\s+/i.test(target[0]));
  const mode = closest ? 'closest' : explicitNear || radius ? 'near' : current?.mode ?? 'near';
  const radiusMi = radius ? distanceMiles(radius[1] ?? '1', radius[2] ?? 'mi') : target && mode === 'near' ? 1 : current?.radiusMi ?? 1;
  const result = proximitySchema.safeParse({ destination, radiusMi, mode });
  return result.success ? result.data : current;
}

function validCoordinates(latitude: number | undefined, longitude: number | undefined): boolean {
  return typeof latitude === 'number' && Number.isFinite(latitude) && Math.abs(latitude) <= 90 && typeof longitude === 'number' && Number.isFinite(longitude) && Math.abs(longitude) <= 180;
}

export function straightLineMiles(a: { latitude: number; longitude: number }, b: { latitude: number; longitude: number }) {
  const radians = (n: number) => n * Math.PI / 180;
  const h = Math.sin(radians(b.latitude - a.latitude) / 2) ** 2 + Math.cos(radians(a.latitude)) * Math.cos(radians(b.latitude)) * Math.sin(radians(b.longitude - a.longitude) / 2) ** 2;
  return 3958.7613 * 2 * Math.asin(Math.sqrt(Math.min(1, h)));
}

/** Only resolved provider branches and official listing coordinates can establish proximity. */
export function assessProximity(unit: Unit, request: ProximityRequest, branches: PlaceBranch[]) {
  if (unit.dataSource !== 'official' || !unit.buildingAddress || !validCoordinates(unit.latitude, unit.longitude))
    return { status: 'unknown' as const, label: 'Apartment coordinates unavailable or approximate; proximity needs confirmation' };
  const latitude = unit.latitude, longitude = unit.longitude;
  if (latitude === undefined || longitude === undefined) return { status: 'unknown' as const, label: 'Apartment location unavailable' };
  const nearest = branches.filter(b => validCoordinates(b.latitude, b.longitude)).map(branch => ({ branch, distanceMi: straightLineMiles({ latitude, longitude }, branch) })).sort((a, b) => a.distanceMi - b.distanceMi)[0];
  if (!nearest) return { status: 'unknown' as const, label: `${request.destination} has not been resolved by Google Places; proximity is unconfirmed` };
  if (request.maxMinutes) return { status: 'unknown' as const, ...nearest, label: `${nearest.distanceMi.toFixed(2)} miles straight-line to ${nearest.branch.name}; requested ${request.maxMinutes}-minute ${request.travelMode?.toLowerCase() ?? 'travel'} limit is unverified — routing data unavailable` };
  const confirmed = request.mode === 'closest' || nearest.distanceMi <= request.radiusMi;
  const rule = request.mode === 'closest' ? 'ranked by closest straight-line distance' : `requested radius ${request.radiusMi} miles`;
  return { status: confirmed ? 'confirmed' as const : 'unmet' as const, ...nearest, label: `${nearest.distanceMi.toFixed(2)} miles straight-line to ${nearest.branch.name}, ${nearest.branch.address}; ${rule}${confirmed ? '' : ' — no verified branch within this radius'}` };
}

export function proximityLimitation(request: ProximityRequest, resolution: ProximityResolution | null = null) {
  if (resolution && resolution.status !== 'resolved') return resolution.message;
  return `Proximity to ${request.destination} is unconfirmed. Requested rule: ${request.mode === 'closest' ? 'closest by straight-line distance' : `${request.radiusMi} mile${request.radiusMi === 1 ? '' : 's'} straight-line`}. Google Places has not resolved this destination, so shown homes are candidates for your other preferences, not confirmed proximity matches.`;
}

export function proximityRuleLabel(request: ProximityRequest) {
  if (request.maxMinutes) return `Within ${request.maxMinutes} minutes ${request.travelMode?.toLowerCase() ?? 'travel'} of ${request.destination} · routing unverified`;
  return request.mode === 'closest'
    ? `Closest to ${request.destination} · ranked by straight-line distance · no radius limit`
    : `Within ${request.radiusMi} mile${request.radiusMi === 1 ? '' : 's'} straight-line of ${request.destination}`;
}

export function proximityCacheKey(request: ProximityRequest, location: string) {
  return `${request.destination.trim().toLowerCase()}|${request.kind ?? 'auto'}|${location.trim().toLowerCase()}`;
}

export function failedProximity(request: ProximityRequest, location: string, areaLabel: string, message: string): ProximityResolution {
  return { status: 'failed', destination: request.destination, location, areaLabel, branches: [], candidates: [], message };
}
