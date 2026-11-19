import { describe, it, expect, vi, beforeEach } from 'vitest';
const env = vi.hoisted(() => ({ rows: new Map<string, Record<string, unknown>>(), owner: 'renter-one', identity: true }));
vi.mock('@tanstack/react-start', () => ({ createServerFn: () => {
  let validate = (input: unknown) => input;
  const builder = { middleware: () => builder, inputValidator: (fn: typeof validate) => { validate = fn; return builder; }, handler: (fn: (args: unknown) => unknown) => (args: { data: unknown }) => Promise.resolve().then(() => fn({ data: validate(args.data), context: { userId: env.owner, supabase: { from: () => ({ select: () => ({ eq: (_key: string, id: string) => ({ maybeSingle: async () => ({ data: env.rows.get(id)?.['user_id'] === env.owner ? env.rows.get(id) : null }) }) }) }) } } })) };
  return builder;
} }));
vi.mock('@/integrations/supabase/auth-middleware', () => ({ requireSupabaseAuth: {} }));
vi.mock('./data', () => ({ units: [{ id: 'selected-apartment' }] }));
vi.mock('./google-integration-status', () => ({ checkGoogleIdentity: async () => ({ connected: env.identity, error: 'Demo Gmail disconnected' }) }));
vi.mock('@/integrations/supabase/client.server', () => ({ supabaseAdmin: { from: () => ({
  insert: async (row: Record<string, unknown>) => { const id = String(row['id']); if (env.rows.has(id)) return { error: { code: '23505' } }; env.rows.set(id, { ...row, status: 'sending' }); return { error: null }; },
  update: (patch: Record<string, unknown>) => {
    let id = '';
    const chain = { eq: (key: string, value: string) => { if (key === 'id') id = value; return chain; }, select: () => chain, single: async () => { const row = { ...env.rows.get(id), ...patch }; env.rows.set(id, row); return { data: row, error: null }; }, then: (resolve: (result: object) => unknown) => { env.rows.set(id, { ...env.rows.get(id), ...patch }); return Promise.resolve(resolve({ error: null })); } };
    return chain;
  },
}) } }));
import { sendGmail } from './gmail-send.functions';
const input = { requestId: 'd3e79d54-9675-4ae7-8087-f626dbb72184', unitId: 'selected-apartment', to: 'Siningn2s4@gmail.com', subject: 'Apartment test', body: 'Please confirm fees.', confirmed: true as const };
describe('Gmail receipt and duplicate safety (provider stub; no mail delivered)', () => {
  beforeEach(() => { env.rows.clear(); env.identity = true; env.owner = 'renter-one'; vi.stubEnv('LOVABLE_API_KEY', 'test-gateway'); vi.stubEnv('GOOGLE_MAIL_API_KEY', 'test-connection'); });
  it('stores real returned IDs and provider timestamp, without sending twice', async () => {
    const request = vi.fn().mockResolvedValueOnce(new Response(JSON.stringify({ id: 'gmail-message', threadId: 'gmail-thread' }))).mockResolvedValueOnce(new Response(JSON.stringify({ internalDate: '1794958200000' })));
    vi.stubGlobal('fetch', request);
    const receipt = await sendGmail({ data: input });
    expect(receipt.gmail_message_id).toBe('gmail-message'); expect(receipt.gmail_thread_id).toBe('gmail-thread'); expect(receipt.sent_at).toBe(new Date(1794958200000).toISOString());
    await sendGmail({ data: input }); expect(request).toHaveBeenCalledTimes(2);
    expect(String(request.mock.calls[1]?.[0])).toContain('/gmail-message?format=minimal&fields=internalDate');
  });
  it('shows failed status rather than success on a Gmail rejection', async () => {
    const request = vi.fn().mockResolvedValue(new Response(JSON.stringify({ error: { message: 'Permission expired' } }), { status: 403 })); vi.stubGlobal('fetch', request);
    await expect(sendGmail({ data: input })).rejects.toThrow('403: Permission expired'); expect(env.rows.get(input.requestId)?.['status']).toBe('failed');
    await expect(sendGmail({ data: input })).rejects.toThrow(); expect(request).toHaveBeenCalledTimes(1);
  });
  it('reserves the same request only once for concurrent confirmation clicks', async () => {
    const request = vi.fn().mockResolvedValueOnce(new Response(JSON.stringify({ id: 'gmail-message', threadId: 'gmail-thread' }))).mockResolvedValueOnce(new Response(JSON.stringify({ internalDate: '1794958200000' })));
    vi.stubGlobal('fetch', request);
    const results = await Promise.allSettled([sendGmail({ data: input }), sendGmail({ data: input })]);
    expect(results.filter(r => r.status === 'fulfilled')).toHaveLength(1);
    expect(request.mock.calls.filter(call => String(call[0]).endsWith('/send'))).toHaveLength(1);
  });
  it('locks ambiguous timeout attempts against duplicate delivery', async () => {
    const request = vi.fn().mockRejectedValue(new Error('timeout')); vi.stubGlobal('fetch', request);
    await expect(sendGmail({ data: input })).rejects.toThrow('Delivery could not be confirmed'); expect(env.rows.get(input.requestId)?.['status']).toBe('unknown');
    await expect(sendGmail({ data: input })).rejects.toThrow(); expect(request).toHaveBeenCalledTimes(1);
  });
  it('requires confirmation before any Gmail action', async () => {
    const request = vi.fn(); vi.stubGlobal('fetch', request);
    await expect(sendGmail({ data: { ...input, confirmed: false } as unknown as typeof input })).rejects.toThrow(); expect(request).not.toHaveBeenCalled();
  });
  it('blocks disconnected demo Gmail before reserving or sending', async () => {
    env.identity = false; const request = vi.fn(); vi.stubGlobal('fetch', request);
    await expect(sendGmail({ data: input })).rejects.toThrow('Demo Gmail disconnected'); expect(request).not.toHaveBeenCalled(); expect(env.rows.size).toBe(0);
  });
});