import { beforeEach, describe, expect, it, vi } from 'vitest';
const state = vi.hoisted(() => ({ generate: vi.fn() }));
vi.mock('@tanstack/react-start', () => ({ createServerFn: () => {
  let validate = (input: unknown) => input;
  const builder = { inputValidator: (fn: typeof validate) => { validate = fn; return builder; }, handler: (fn: (args: unknown) => unknown) => (args: { data: unknown }) => Promise.resolve().then(() => fn({ data: validate(args.data) })) };
  return builder;
} }));
vi.mock('@tanstack/react-start/server', () => ({ setResponseHeader: vi.fn() }));
vi.mock('@lovable.dev/ai-gateway', () => ({ generateResponse: state.generate, GatewayError: class extends Error {} }));
import { askPrivacyQuestion } from './privacy-questions.functions';
describe('privacy AI result validation', () => {
  beforeEach(() => { vi.clearAllMocks(); state.generate.mockResolvedValue({ status: 'completed', output: [{ type: 'message', content: [{ type: 'output_text', text: JSON.stringify({ answer: 'No. Your profile remains.', sources: ['removal'] }) }] }] }); });
  it('uses the original model and only the independent question', async () => {
    const result = await askPrivacyQuestion({ data: { question: 'Does chat clearing delete my profile?' } });
    expect(result).toEqual({ ok: true, answer: 'No. Your profile remains.', sources: ['removal'] });
    expect(state.generate.mock.calls[0]?.[0].model).toBe('openai/gpt-6-astra');
    expect(state.generate.mock.calls[0]?.[0].input).toEqual([{ role: 'user', content: 'Does chat clearing delete my profile?' }]);
  });
  it('rejects account context before making an AI call', async () => {
    await expect(askPrivacyQuestion({ data: { question: 'Privacy?', chat: ['secret'] } })).rejects.toThrow();
    expect(state.generate).not.toHaveBeenCalled();
  });
  it('reports failure without inventing an answer or replaying inference', async () => {
    state.generate.mockRejectedValue(new Error('unavailable'));
    const result = await askPrivacyQuestion({ data: { question: 'Privacy?' } });
    expect(result.ok).toBe(false); expect(state.generate).toHaveBeenCalledTimes(1);
  });
  it('rejects unsupported source IDs', async () => {
    state.generate.mockResolvedValue({ status: 'completed', output: [{ type: 'message', content: [{ type: 'output_text', text: '{"answer":"Unverified","sources":["made-up"]}' }] }] });
    expect((await askPrivacyQuestion({ data: { question: 'Privacy?' } })).ok).toBe(false);
  });
});