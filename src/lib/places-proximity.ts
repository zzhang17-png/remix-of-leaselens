import { z } from 'zod';
import { locationChoice, DTLA_LOCATION, type LocationChoice } from './locations';
import { placeBranchSchema, proximitySchema, straightLineMiles, type PlaceBranch, type ProximityResolution } from './search-proximity';

export const placesProximityInputSchema = z.object({
  request: proximitySchema,
  location: z.string().max(200).default(''),
});
export type PlacesProximityInput = z.infer<typeof placesProximityInputSchema>;

const AREAS: Record<LocationChoice, { label: string; query: string; latitude: number; longitude: number; radius: number }> = {
  'Downtown Los Angeles (DTLA)': { label: 'Downtown Los Angeles', query: 'Downtown Los Angeles, CA', latitude: 34.0407, longitude: -118.2468, radius: 8000 },
  'Arts District': { label: 'Arts District', query: 'Arts District, Los Angeles, CA', latitude: 34.0405, longitude: -118.2345, radius: 3500 },
  'Little Tokyo': { label: 'Little Tokyo', query: 'Little Tokyo, Los Angeles, CA', latitude: 34.0505, longitude: -118.2395, radius: 3000 },
  'South Park': { label: 'South Park', query: 'South Park, Los Angeles, CA', latitude: 34.0403, longitude: -118.263, radius: 3500 },
  'Financial District': { label: 'Financial District', query: 'Financial District, Los Angeles, CA', latitude: 34.0505, longitude: -118.255, radius: 3000 },
};

export function proximitySearchArea(location: string) {
  return AREAS[locationChoice(location) ?? DTLA_LOCATION];
}

export function isSpecificDestination(destination: string) {
  return /\bat\s+\d{1,6}\s+/i.test(destination) || /^\d{1,6}\s+\S+/.test(destination.trim());
}

export function placesTextSearchBody(input: PlacesProximityInput) {
  const area = proximitySearchArea(input.location);
  const specific = input.request.kind === 'specific' || isSpecificDestination(input.request.destination);
  const raw = input.request.destination.trim();
  const destination = namedChainIdentity(raw) === 'wholefoodsmarket' ? 'Whole Foods Market' : destinationCategory(raw)?.query ?? raw;
  const textQuery = specific
    ? `${destination}${/los angeles/i.test(destination) ? '' : `, ${area.query}`}`
    : `${destination} in ${area.query}`;
  const circle = { center: { latitude: area.latitude, longitude: area.longitude }, radius: area.radius };
  return {
    textQuery,
    pageSize: specific ? 5 : 20,
    locationBias: { circle },
  };
}

const providerPlaceSchema = z.object({
  id: z.string(),
  displayName: z.object({ text: z.string() }).passthrough(),
  formattedAddress: z.string(),
  location: z.object({ latitude: z.number(), longitude: z.number() }),
  types: z.array(z.string()).optional(),
});
const providerResponseSchema = z.object({ places: z.array(z.unknown()).max(20).optional() });

function addressKey(address: string) {
  return address.toLowerCase().replace(/[^a-z0-9]/g, '');
}

/** Match provider place identity, not text mentions or a keyword substring. */
export function namedChainIdentity(destination: string) {
  const key = destination.toLowerCase().replace(/[^a-z0-9]/g, '');
  const aliases: Record<string, string> = { wholefoods: 'wholefoodsmarket', wholefoodsmarket: 'wholefoodsmarket', traderjoes: 'traderjoes', cvs: 'cvspharmacy' };
  return aliases[key] ?? key;
}

/** Explicit supported category aliases require provider type or literal category-name evidence. */
export function destinationCategory(destination: string) {
  const key = destination.toLowerCase().trim();
  if (/^gyms?$/.test(key)) return { query: 'gym', types: ['gym', 'fitness_center'], name: /\b(?:gym|fitness center|fitness centre)\b/i };
  if (/^(?:movie (?:theatres?|theaters?)|cinemas?)$/.test(key)) return { query: 'movie theater', types: ['movie_theater'], name: /\b(?:cinema|movie theater|movie theatre)\b/i };
  if (/^parks?$/.test(key)) return { query: 'park', types: ['park'], name: /\bparks?\b/i };
  return null;
}

function resolutionBase(input: PlacesProximityInput): Omit<ProximityResolution, 'status' | 'message' | 'branches' | 'candidates'> {
  return { destination: input.request.destination, location: input.location, areaLabel: proximitySearchArea(input.location).label };
}

export function resolvePlacesPayload(payload: unknown, input: PlacesProximityInput): ProximityResolution {
  const parsed = providerResponseSchema.safeParse(payload);
  const base = resolutionBase(input);
  if (!parsed.success) return { ...base, status: 'failed', branches: [], candidates: [], message: 'Google Places returned an unreadable response. Distances were not calculated; try the lookup again.' };
  // An incomplete provider row must not discard other verified locations.
  const places = (parsed.data.places ?? []).flatMap(value => {
    const place = providerPlaceSchema.safeParse(value);
    if (!place.success) return [];
    const coordinates = placeBranchSchema.safeParse({ id: place.data.id, name: place.data.displayName.text, address: place.data.formattedAddress, ...place.data.location });
    return coordinates.success ? [place.data] : [];
  });
  if (parsed.data.places?.length && !places.length) return { ...base, status: 'failed', branches: [], candidates: [], message: 'Google Places returned locations without valid names, addresses or coordinates. No distances were calculated; try the lookup again.' };
  const verifiedCategory = destinationCategory(input.request.destination);
  const category = Boolean(verifiedCategory) || /^(?:parks?|church(?:es)?|caf[eé]s?|restaurants?|pharmac(?:y|ies)|grocery stores?|supermarkets?|gyms?|ice cream shops?|metro stations?)$/i.test(input.request.destination);
  const specific = input.request.kind === 'specific' || isSpecificDestination(input.request.destination);
  const business = input.request.destination.split(/\s+at\s+\d/i)[0]?.trim() ?? '';
  const identity = namedChainIdentity(business);
  const knownChain = /^(?:wholefoodsmarket|vons|ralphs|traderjoes|target|costco|starbucks|cvspharmacy|walgreens)$/.test(identity);
  const identityMatch = (name: string) => namedChainIdentity(name) === identity;
  const chain = !specific && !category && (knownChain || places.some(p => identityMatch(p.displayName.text)));
  const namedAddress = specific && !/^\d/.test(business) && Boolean(business);
  const accepted = places.filter(p => verifiedCategory ? Boolean(p.types?.some(type => verifiedCategory.types.includes(type)) || (!p.types?.length && verifiedCategory.name.test(p.displayName.text))) : !(chain || namedAddress) || identityMatch(p.displayName.text));
  const branches = accepted.map(place => placeBranchSchema.parse({
    id: place.id,
    name: place.displayName.text,
    address: place.formattedAddress,
    latitude: place.location.latitude,
    longitude: place.location.longitude,
  })).filter((place, index, all) => all.findIndex(other => other.id === place.id) === index);
  if (!branches.length) return { ...base, status: 'not_found', branches: [], candidates: [], message: `No verified ${input.request.destination} branch was found in the ${base.areaLabel} search area. No unrelated business was substituted; apartment requirements are unchanged.` };
  const requested = input.request.destination.toLowerCase().replace(/[^a-z0-9]/g, '');
  const named = branches.filter(b => b.name.toLowerCase().replace(/[^a-z0-9]/g, '').includes(requested));
  const names = new Set(named.map(b => b.name.toLowerCase().replace(/[^a-z0-9]/g, '')));
  const typeMatch = places.some(p => p.types?.some(type => type.replaceAll('_', '').includes(requested.replace(/s$/, ''))));
  const ambiguousName = !specific && input.request.kind !== 'multiple' && !category && !chain && !typeMatch && branches.length > 1 && (named.length === 0 || names.size > 1);
  if (ambiguousName) return { ...base, status: 'ambiguous', branches: [], candidates: branches.slice(0, 5), message: `Several places could mean “${input.request.destination}”. Choose an exact destination, or clarify that any matching branch or category is acceptable.` };
  if (!specific && !category && !chain && !typeMatch && input.request.kind !== 'multiple') return { ...base, status: 'not_found', branches: [], candidates: [], message: `No verified ${input.request.destination} business was found. No similarly named business was substituted; apartment requirements are unchanged.` };
  if (specific) {
    const streetNumber = input.request.destination.match(/\b(\d{1,6})\s+\S+/)?.[1];
    const exactNumber = streetNumber ? branches.filter(branch => branch.address.match(/^\s*(\d{1,6})\b/)?.[1] === streetNumber) : [];
    if (streetNumber && !exactNumber.length) return { ...base, status: 'not_found', branches: [], candidates: [], message: `No result confirms the requested street number for “${input.request.destination}”. Clarify the full address; no nearby substitute was used.` };
    const destinationBranches = exactNumber.length ? exactNumber : branches;
    const groups = new Map<string, PlaceBranch[]>();
    for (const branch of destinationBranches) {
      const key = addressKey(branch.address);
      groups.set(key, [...(groups.get(key) ?? []), branch]);
    }
    if (groups.size > 1) {
      const candidates = [...groups.values()].map(group => group[0]).filter((place): place is PlaceBranch => Boolean(place)).slice(0, 5);
      return { ...base, status: 'ambiguous', branches: [], candidates, message: `Google Places returned more than one address for “${input.request.destination}”. Choose the exact destination before distances are calculated.` };
    }
    const firstBranch = destinationBranches[0];
    if (!firstBranch) return { ...base, status: 'not_found', branches: [], candidates: [], message: 'The exact destination could not be resolved.' };
    const firstAddress = firstBranch.address;
    const sameAddress = destinationBranches.filter(branch => addressKey(branch.address) === addressKey(firstAddress));
    return { ...base, status: 'resolved', branches: sameAddress, candidates: [], message: `Resolved ${sameAddress[0]?.name ?? input.request.destination} at ${sameAddress[0]?.address ?? base.areaLabel}. Distances use Google Places coordinates and verified apartment coordinates.` };
  }
  const area = proximitySearchArea(input.location);
  const nearbyBranches = branches.filter(branch => straightLineMiles({ latitude: area.latitude, longitude: area.longitude }, branch) * 1609.344 <= area.radius);
  if (!nearbyBranches.length) return { ...base, status: 'not_found', branches: [], candidates: [], message: `Google Places found no results for “${input.request.destination}” within the supported ${base.areaLabel} search area. No apartment proximity match has been confirmed.` };
  return { ...base, status: 'resolved', branches: nearbyBranches, candidates: [], message: `Resolved ${nearbyBranches.length} Google Places ${nearbyBranches.length === 1 ? 'location' : 'locations'} for “${input.request.destination}” in ${base.areaLabel}. Each apartment is measured to its nearest returned location.` };
}

export function placesProviderError(status: number, body: string) {
  let reason = '';
  let message = '';
  try {
    const data = JSON.parse(body) as { error?: { message?: string; details?: { reason?: string }[] }; message?: string };
    reason = data.error?.details?.find(detail => detail.reason)?.reason ?? '';
    message = data.error?.message ?? data.message ?? '';
  } catch { /* Provider responses are untrusted and may not be JSON. */ }
  if (status === 403 && reason === 'API_KEY_HTTP_REFERRER_BLOCKED') return 'Google Maps server key is referrer-restricted. In Google Cloud Console, set the server key application restrictions to None or IP addresses.';
  if (status === 403 && reason === 'API_KEY_SERVICE_BLOCKED') return 'Google Maps server key does not allow Places API (New). Add Places API (New) to the server key allowed-APIs list in Google Cloud Console.';
  if (status === 403) return 'Google Places denied the request (403). Check the Google Maps server key restrictions and Places API (New) access.';
  if (status === 401) return 'Google Places authorization failed. Check the linked Google Maps connection.';
  if (status === 429) return 'Google Places is temporarily rate-limited. Your filters are preserved; try again shortly.';
  return `Google Places lookup failed (${status})${message ? `: ${message.slice(0, 240)}` : ''}. No distances were calculated.`;
}
