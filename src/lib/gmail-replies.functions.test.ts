import { describe, it, expect, vi, beforeEach } from 'vitest';
const state = vi.hoisted(() => ({ receipt: null as null | { status: string; gmail_message_id: string; gmail_thread_id: string; sent_at: string }, connected: true, query: vi.fn() }));
vi.mock('@tanstack/react-start', () => ({ createServerFn: () => {
  let validate = (input: unknown) => input;
  const builder = { middleware: () => builder, inputValidator: (fn: typeof validate) => { validate = fn; return builder; }, handler: (fn: (args: unknown) => unknown) => (args: { data: unknown }) => Promise.resolve().then(() => {
    const chain = { select: () => chain, eq: (key: string, value: string) => { state.query(key,value); return chain; }, maybeSingle: async () => ({ data: state.receipt, error: null }) };
    return fn({ data: validate(args.data), context: { userId: 'current-renter', supabase: { from: () => chain } } });
  }) }; return builder;
} }));
vi.mock('@/integrations/supabase/auth-middleware', () => ({ requireSupabaseAuth: {} }));
vi.mock('./google-integration-status', () => ({ checkGoogleIdentity: async () => ({ connected: state.connected, error: 'Demo authorization expired' }) }));
import { checkGmailReplies } from './gmail-replies.functions';
const input = { receiptId: 'd3e79d54-9675-4ae7-8087-f626dbb72184' };
describe('reply retrieval authorization boundary', () => {
  beforeEach(() => { state.receipt=null; state.connected=true; state.query.mockClear(); vi.stubEnv('LOVABLE_API_KEY','test-key'); vi.stubEnv('GOOGLE_MAIL_API_KEY','test-connection'); });
  it('rejects missing or other-owner receipts before any Gmail call', async () => {
    const fetcher=vi.fn();vi.stubGlobal('fetch',fetcher);
    await expect(checkGmailReplies({data:input})).rejects.toThrow('No sent LeaseLens Gmail record');
    expect(state.query).toHaveBeenCalledWith('id',input.receiptId);expect(state.query).toHaveBeenCalledWith('user_id','current-renter');expect(fetcher).not.toHaveBeenCalled();
  });
  it('rejects unsent records without reading Gmail', async () => {
    state.receipt={status:'failed',gmail_message_id:'sent-1',gmail_thread_id:'thread-1',sent_at:'2026-11-17T23:00:00Z'};
    const fetcher=vi.fn();vi.stubGlobal('fetch',fetcher);await expect(checkGmailReplies({data:input})).rejects.toThrow();expect(fetcher).not.toHaveBeenCalled();
  });
  it('reads only the server-stored Gmail thread for the owner record', async () => {
    state.receipt={status:'sent',gmail_message_id:'sent-1',gmail_thread_id:'thread-1',sent_at:'2026-11-17T23:00:00Z'};
    const fetcher=vi.fn().mockResolvedValue(new Response(JSON.stringify({id:'thread-1',messages:[{id:'sent-1',threadId:'thread-1',labelIds:['SENT'],internalDate:'1794956400000'}]})));vi.stubGlobal('fetch',fetcher);
    const result=await checkGmailReplies({data:input});expect(result.error).toBeNull();expect(result.replies).toEqual([]);expect(fetcher.mock.calls[0]?.[0]).toContain('/threads/thread-1?format=full');
  });
  it('returns a disconnected error and does not fabricate replies', async () => {
    state.receipt={status:'sent',gmail_message_id:'sent-1',gmail_thread_id:'thread-1',sent_at:'2026-11-17T23:00:00Z'};state.connected=false;
    const fetcher=vi.fn();vi.stubGlobal('fetch',fetcher);const result=await checkGmailReplies({data:input});expect(result.error).toBe('Demo authorization expired');expect(result.needsReconnect).toBe(true);expect(fetcher).not.toHaveBeenCalled();
  });
});