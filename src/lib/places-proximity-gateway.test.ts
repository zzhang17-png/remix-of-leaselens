import { beforeEach, describe, expect, it, vi } from 'vitest';
import { lookupPlacesProximity } from './places-proximity-gateway.server';

const payload = { places: [{ id: 'market', displayName: { text: 'Whole Foods Market' }, formattedAddress: '788 S Grand Ave, Los Angeles, CA 90017, USA', location: { latitude: 34.0461171, longitude: -118.25748 } }] };
const input = { request: { destination: 'Whole Foods at 788 S Grand Avenue', radiusMi: 1, mode: 'near' as const }, location: 'Downtown LA' };

describe('bounded Google Places gateway helper', () => {
  const fetcher = vi.fn();
  beforeEach(() => {
    vi.clearAllMocks();
    fetcher.mockResolvedValue(new Response(JSON.stringify(payload), { status: 200 }));
  });

  it('calls only the gateway with server credentials and returns provider branch coordinates', async () => {
    const result = await lookupPlacesProximity({ ...input, request: { ...input.request, destination: 'Whole Foods at 788 S Grand Avenue — gateway test 1' } }, 'gateway-test', 'connection-test', fetcher);
    expect(result.status).toBe('resolved');
    expect(result.branches[0]?.latitude).toBe(34.0461171);
    const [url, options] = fetcher.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://connector-gateway.lovable.dev/google_maps/places/v1/places:searchText');
    expect(options.headers).toMatchObject({ Authorization: 'Bearer gateway-test', 'X-Connection-Api-Key': 'connection-test', 'X-Goog-FieldMask': 'places.id,places.displayName,places.formattedAddress,places.location,places.types' });
    expect(JSON.parse(String(options.body)).pageSize).toBe(5);
  });
  it('caches repeated destination and area lookups', async () => {
    const cachedInput = { ...input, request: { ...input.request, destination: 'Whole Foods at 788 S Grand Avenue — gateway cache test' } };
    await lookupPlacesProximity(cachedInput, 'gateway-test', 'connection-test', fetcher);
    await lookupPlacesProximity(cachedInput, 'gateway-test', 'connection-test', fetcher);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it('surfaces Places authorization failures without fabricating branches', async () => {
    fetcher.mockResolvedValue(new Response(JSON.stringify({ error: { message: 'Denied', details: [{ reason: 'API_KEY_SERVICE_BLOCKED' }] } }), { status: 403 }));
    const result = await lookupPlacesProximity({ ...input, request: { ...input.request, destination: 'Whole Foods at 788 S Grand Avenue — gateway 403 test' } }, 'gateway-test', 'connection-test', fetcher);
    expect(result.status).toBe('failed');
    expect(result.branches).toEqual([]);
    expect(result.message).toContain('Places API (New)');
  });
  it('does not call Google when the linked connection is missing', async () => {
    const result = await lookupPlacesProximity(input, 'gateway-test', '', fetcher);
    expect(result.status).toBe('failed');
    expect(fetcher).not.toHaveBeenCalled();
  });
});
