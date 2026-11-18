import { beforeEach, describe, expect, it, vi } from 'vitest';
const state = vi.hoisted(() => ({ receipt: null as null | { status: string; body: string }, query: vi.fn(), retrieve: vi.fn(), generate: vi.fn() }));
vi.mock('@tanstack/react-start', () => ({ createServerFn: () => {
  let validate = (input: unknown) => input;
  const builder = { middleware: () => builder, inputValidator: (fn: typeof validate) => { validate = fn; return builder; }, handler: (fn: (args: unknown) => unknown) => (args: { data: unknown }) => Promise.resolve().then(() => {
    const chain = { select: () => chain, eq: (key: string, value: string) => { state.query(key, value); return chain; }, maybeSingle: async () => ({ data: state.receipt, error: null }) };
    return fn({ data: validate(args.data), context: { userId: 'owner', supabase: { from: () => chain } } });
  }) }; return builder;
} }));
vi.mock('@/integrations/supabase/auth-middleware', () => ({ requireSupabaseAuth: {} }));
vi.mock('./google-integration-status', () => ({ checkGoogleIdentity: async () => ({ connected: true }) }));
vi.mock('./gmail-replies', () => ({ retrieveSavedThread: state.retrieve }));
vi.mock('@lovable.dev/ai-gateway', () => ({ generateResponse: state.generate, GatewayError: class extends Error {} }));
import { analyzeGmailReply } from './gmail-analysis.functions';
const input = { receiptId: 'd3e79d54-9675-4ae7-8087-f626dbb72184', replyId: 'reply-1', consent: true as const };
describe('Gmail analysis source isolation', () => {
  beforeEach(() => {
    vi.clearAllMocks(); vi.stubEnv('LOVABLE_API_KEY', 'test'); vi.stubEnv('GOOGLE_MAIL_API_KEY', 'demo');
    state.receipt = { status: 'sent', body: 'What is rent?' };
    state.retrieve.mockResolvedValue({ error: null, replies: [{ id: 'reply-1', body: 'Rent is $2,400.' }] });
    state.generate.mockResolvedValue({ status: 'completed', error: null, output: [{ type: 'message', content: [{ type: 'output_text', text: JSON.stringify({ details: [{ sentenceId: 0, topic: 'Price', confidence: 'high', category: 'confirmed', claim: 'Rent is $2,400.', evidence: 'Rent is $2,400.', sourceLabel: 'Property-provided — not independently verified' }], answers: [{ questionId: 0, sentenceIds: [0] }] }) }] }] });
  });
  it('checks owner-scoped sent receipts before calling either Gmail or AI', async () => {
    state.receipt = null;
    await expect(analyzeGmailReply({ data: input })).rejects.toThrow('No sent');
    expect(state.query).toHaveBeenCalledWith('user_id', 'owner'); expect(state.retrieve).not.toHaveBeenCalled(); expect(state.generate).not.toHaveBeenCalled();
  });
  it('rejects arbitrary reply IDs outside the receipt thread', async () => {
    await expect(analyzeGmailReply({ data: { ...input, replyId: 'unrelated' } })).rejects.toThrow('No readable real reply');
    expect(state.generate).not.toHaveBeenCalled();
  });
  it('never accepts browser-supplied reply bodies or unconfirmed AI requests', async () => {
    await expect(analyzeGmailReply({ data: { ...input, body: 'Invented text' } })).rejects.toThrow();
    await expect(analyzeGmailReply({ data: { ...input, consent: false } })).rejects.toThrow();
    expect(state.generate).not.toHaveBeenCalled();
  });
  it('uses only freshly retrieved reply sentences and sent questions, never apartment facts', async () => {
    const result = await analyzeGmailReply({ data: input });
    expect(JSON.parse(state.generate.mock.calls[0]?.[0].input)).toEqual({ outputFormat: 'JSON', replySentences: [{ id: 0, sentence: 'Rent is $2,400.' }], questions: [{ id: 0, question: 'What is rent?' }] });
    expect(result.analysis.details[0]?.evidence).toBe('Rent is $2,400.');
  });
  it('returns explicitly labeled reply-only fallback, never simulated facts, when the real model fails', async () => {
    state.generate.mockRejectedValue(new Error('provider failed'));
    const result = await analyzeGmailReply({ data: input });
    expect(result.analysis.method).toBe('fallback');
    expect(result.analysis.details[0]?.evidence).toBe('Rent is $2,400.');
    expect(result.analysis.unanswered).toEqual(['What is rent?']);
    expect(state.generate).toHaveBeenCalledTimes(1);
  });
  it('passes complete demo reply sentences and sent bullet requests to the live model', async () => {
    state.receipt = { status: 'sent', body: 'Please confirm:\n• Pets policy\n• Nighttime noise conditions' };
    state.retrieve.mockResolvedValue({ error: null, replies: [{ id: 'reply-1', body: 'Demo only. Pets are allowed with a $500 deposit and $50 in\nmonthly pet rent.\n\nBest,\nOffice' }] });
    await analyzeGmailReply({ data: input });
    const request = state.generate.mock.calls[0]?.[0];
    expect(JSON.parse(request.input)).toEqual({ outputFormat: 'JSON', replySentences: [{ id: 0, sentence: 'Demo only.' }, { id: 1, sentence: 'Pets are allowed with a $500 deposit and $50 in\nmonthly pet rent.' }], questions: [{ id: 0, question: 'Pets policy' }, { id: 1, question: 'Nighttime noise conditions' }] });
    expect(request.instructions).toContain('Demo-provided — not independently verified');
    expect(request.instructions).toContain('A demo disclaimer changes provenance ONLY');
  });
});