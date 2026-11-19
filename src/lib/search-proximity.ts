import { z } from 'zod';
import type { Unit } from './types';

export const proximitySchema = z.object({
  destination: z.string().trim().min(1).max(200),
  radiusMi: z.number().positive().max(100).default(1),
});
export type ProximityRequest = z.infer<typeof proximitySchema>;
export interface PlaceBranch { id: string; name: string; address: string; latitude: number; longitude: number }

export function extractProximity(text: string, current: ProximityRequest | null): ProximityRequest | null {
  const radius = text.match(/\b(?:within|radius(?: of| to)?|within a|under)\s+(\d+(?:\.\d+)?)\s*(miles?|mi\b|kilometers?|km\b)/i);
  const target = text.match(/\bnear\s+(?:a\s+|an\s+|the\s+)?(.+?)(?=\s+(?:with|under|for under|including|based on|that fits|and (?:a |an )?(?:gym|pool|parking|balcony)|within)\b|[,.!?]|$)/i)
    ?? text.match(/\bwithin\s+\d+(?:\.\d+)?\s*(?:miles?|mi|kilometers?|km)\s+of\s+(.+?)(?=\s+(?:with|under|including)\b|[.!?]|$)/i);
  const destination = target?.[1]?.trim().replace(/[,.]+$/, '') ?? current?.destination;
  if (!destination) return null;
  const radiusMi = radius ? Number(radius[1]) * (/^k/i.test(radius[2] ?? '') ? 0.621371 : 1) : target ? 1 : current?.radiusMi ?? 1;
  const result = proximitySchema.safeParse({ destination, radiusMi });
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
  if (!nearest) return { status: 'unknown' as const, label: `${request.destination} has not been resolved by a place-search service; proximity is unconfirmed` };
  return { status: nearest.distanceMi <= request.radiusMi ? 'confirmed' as const : 'unmet' as const, ...nearest, label: `${nearest.distanceMi.toFixed(2)} miles straight-line to ${nearest.branch.name}, ${nearest.branch.address}; requested radius ${request.radiusMi} miles` };
}

export function proximityLimitation(request: ProximityRequest) {
  return `Proximity to ${request.destination} is unconfirmed. Requested radius: ${request.radiusMi} mile${request.radiusMi === 1 ? '' : 's'} (straight-line; “near” defaults to 1 mile). Google Maps Places is not connected, so I cannot resolve the destination, identify branches, or confirm any nearby matches. Any homes shown are candidates for your other preferences, not confirmed proximity matches. Change the radius above or clarify the destination in a follow-up; your other requirements stay unchanged.`;
}