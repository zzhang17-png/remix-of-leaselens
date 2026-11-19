import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { notebookSchema, emptyNotebook } from './private-cost';
import { getUnit } from './data';

export const readCostNotebooks = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { data, error } = await context.supabase.from('unit_cost_notebooks').select('unit_id,notebook').eq('owner_id', context.userId);
  if (error) throw new Error('Your private cost questions could not be loaded.');
  return (data ?? []).map(row => ({ unitId: row.unit_id, notebook: notebookSchema.safeParse(row.notebook).data ?? emptyNotebook }));
});
export const saveCostNotebook = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator(input => z.object({ unitId: z.string().min(1).max(200), notebook: notebookSchema }).strict().parse(input))
  .handler(async ({ data, context }) => {
    if (!getUnit(data.unitId)) throw new Error('This unit is not in the current listing inventory.');
    const { error } = await context.supabase.from('unit_cost_notebooks').upsert({ owner_id: context.userId, unit_id: data.unitId, notebook: data.notebook, updated_at: new Date().toISOString() });
    if (error) throw new Error('Your private cost answers could not be saved. Please retry.');
    return data.notebook;
  });