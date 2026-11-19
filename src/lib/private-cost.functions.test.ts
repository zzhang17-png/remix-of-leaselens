import { beforeEach, describe, expect, it, vi } from 'vitest';
const db = vi.hoisted(() => ({ rows: [] as Record<string, unknown>[], owner: 'owner-a' }));
vi.mock('@tanstack/react-start', () => ({ createServerFn: () => {
  let validate: (input: unknown) => unknown = input => input;
  const builder = { middleware: () => builder, inputValidator: (fn: typeof validate) => { validate = fn; return builder; }, handler: (fn: (args: unknown) => unknown) => async (args?: { data?: unknown }) => fn({ data: validate(args?.data), context: { userId: db.owner, supabase: { from: () => ({ select: () => ({ eq: async (key: string, value: string) => ({ data: db.rows.filter(row => row[key] === value), error: null }) }), upsert: async (row: Record<string, unknown>) => { db.rows = [...db.rows.filter(r => r['owner_id'] !== row['owner_id'] || r['unit_id'] !== row['unit_id']), row]; return { error: null }; } }) } } }) };
  return builder;
} }));
vi.mock('@/integrations/supabase/auth-middleware', () => ({ requireSupabaseAuth: {} }));
vi.mock('./data', () => ({ getUnit: (id: string) => id === 'unit-a' ? { id } : undefined }));
import { readCostNotebooks, saveCostNotebook } from './private-cost.functions';
describe('private cost notebook ownership', () => {
  beforeEach(() => { db.rows = []; db.owner = 'owner-a'; });
  it('uses authenticated owner and reads back only that owner', async () => {
    await saveCostNotebook({ data: { unitId: 'unit-a', notebook: { questions: [], notes: 'Private notes' } } });
    expect(db.rows[0]?.['owner_id']).toBe('owner-a');
    expect(await readCostNotebooks()).toEqual([{ unitId: 'unit-a', notebook: { questions: [], notes: 'Private notes' } }]);
    db.owner = 'owner-b';
    expect(await readCostNotebooks()).toEqual([]);
  });
  it('rejects caller-supplied owner and missing listing IDs', async () => {
    await expect(saveCostNotebook({ data: { unitId: 'unit-a', notebook: { questions: [], notes: '' }, owner_id: 'owner-b' } as never })).rejects.toThrow();
    await expect(saveCostNotebook({ data: { unitId: 'missing', notebook: { questions: [], notes: '' } } })).rejects.toThrow('current listing inventory');
    expect(db.rows).toHaveLength(0);
  });
});