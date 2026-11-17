import { describe, it, expect, vi } from 'vitest';
import { checkGoogleIdentity } from './google-integration-status';

describe('real demo Google identity checks', () => {
  it('checks Gmail identity only with the supplied named key, never messages or sends', async () => {
    const request = vi.fn().mockResolvedValue(Response.json({ emailAddress: 'leaselens.demo@gmail.com' }));
    const result = await checkGoogleIdentity('gmail', 'gateway-secret', 'named-gmail-secret', request);
    expect(request.mock.calls[0]?.[0]).toBe('https://connector-gateway.lovable.dev/google_mail/gmail/v1/users/me/profile?fields=emailAddress');
    expect(request.mock.calls[0]?.[1].method).toBe('GET');
    expect(request.mock.calls[0]?.[1].headers['X-Connection-Api-Key']).toBe('named-gmail-secret');
    expect(result.email).toBe('leaselens.demo@gmail.com');
    expect(result.connected).toBe(true);
    expect(result.checkedAt).not.toBeNull();
    expect(JSON.stringify(result)).not.toContain('secret');
  });
  it('checks Calendar identity only, never existing events or creation', async () => {
    const request = vi.fn().mockResolvedValue(Response.json({ id: 'leaselens.demo@gmail.com' }));
    expect((await checkGoogleIdentity('calendar', 'gateway', 'named-calendar', request)).connected).toBe(true);
    expect(request.mock.calls[0]?.[0]).toBe('https://connector-gateway.lovable.dev/google_calendar/calendar/v3/calendars/primary?fields=id');
    expect(request.mock.calls[0]?.[1].method).toBe('GET');
    expect(request.mock.calls[0]?.[1].headers['X-Connection-Api-Key']).toBe('named-calendar');
  });
  it('never falls back to another connection when the named key is missing', async () => {
    const request = vi.fn();
    const result = await checkGoogleIdentity('gmail', 'gateway', undefined, request);
    expect(request).not.toHaveBeenCalled();
    expect(result.connected).toBe(false);
    expect(result.checkedAt).toBeNull();
  });
  it('rejects a personal account without exposing its email', async () => {
    const request = vi.fn().mockResolvedValue(Response.json({ emailAddress: 'personal@example.com' }));
    const result = await checkGoogleIdentity('gmail', 'gateway', 'named', request);
    expect(result.connected).toBe(false);
    expect(JSON.stringify(result)).not.toContain('personal@example.com');
  });
  it('reports actual authorization status and reason while redacting secrets and connection IDs', async () => {
    const request = vi.fn().mockResolvedValue(Response.json({ error: { message: 'Invalid credentials gateway-secret named-secret std_private' } }, { status: 401 }));
    const result = await checkGoogleIdentity('gmail', 'gateway-secret', 'named-secret', request);
    expect(result.error).toContain('401: Invalid credentials');
    expect(result.connected).toBe(false);
    expect(result.checkedAt).toBeNull();
    expect(JSON.stringify(result)).not.toMatch(/gateway-secret|named-secret|std_private/);
  });
  it('reports network failures as unavailable instead of fabricated success', async () => {
    const request = vi.fn().mockRejectedValue(new Error('network failed'));
    const result = await checkGoogleIdentity('calendar', 'gateway', 'named', request);
    expect(result.connected).toBe(false);
    expect(result.error).toContain('network failure or timeout');
  });
});