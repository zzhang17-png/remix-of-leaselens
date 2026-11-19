import { failedProximity, type ProximityResolution } from './search-proximity';
import { placesProviderError, placesTextSearchBody, proximitySearchArea, resolvePlacesPayload, type PlacesProximityInput } from './places-proximity';

const CACHE_TTL_MS = 5 * 60 * 1000;
const lookupCache = new Map<string, { expires: number; resolution: ProximityResolution }>();

export async function lookupPlacesProximity(data: PlacesProximityInput, key: string | undefined, connection: string | undefined, request: typeof fetch = fetch): Promise<ProximityResolution> {
  const area = proximitySearchArea(data.location);
  const cacheKey = `${data.request.destination.toLowerCase()}|${data.request.kind ?? 'auto'}|${(data.location || 'DTLA').toLowerCase()}`;
  const cached = lookupCache.get(cacheKey);
  if (cached && cached.expires > Date.now()) return cached.resolution;
  if (!key || !connection) return failedProximity(data.request, data.location, area.label, 'The Google Maps connection is unavailable. No places or distances were resolved; your other filters are unchanged.');
  try {
    const response = await request('https://connector-gateway.lovable.dev/google_maps/places/v1/places:searchText', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${key}`,
        'X-Connection-Api-Key': connection,
        'Content-Type': 'application/json',
        'X-Goog-FieldMask': 'places.id,places.displayName,places.formattedAddress,places.location,places.types',
      },
      body: JSON.stringify(placesTextSearchBody(data)),
      signal: AbortSignal.timeout(20000),
    });
    const body = await response.text();
    if (!response.ok) {
      const message = placesProviderError(response.status, body);
      console.error(`Google Places proximity lookup [${response.status}]: ${message}`);
      return failedProximity(data.request, data.location, area.label, message);
    }
    let payload: unknown;
    try { payload = JSON.parse(body); } catch { return failedProximity(data.request, data.location, area.label, 'Google Places returned an unreadable response. No distances were calculated.'); }
    const resolution = resolvePlacesPayload(payload, data);
    if (resolution.status !== 'failed') {
      if (lookupCache.size >= 50) lookupCache.delete(lookupCache.keys().next().value ?? '');
      lookupCache.set(cacheKey, { expires: Date.now() + CACHE_TTL_MS, resolution });
    }
    return resolution;
  } catch {
    return failedProximity(data.request, data.location, area.label, 'The Google Places lookup could not complete because of a network failure or timeout. No distances were calculated; try again.');
  }
}
