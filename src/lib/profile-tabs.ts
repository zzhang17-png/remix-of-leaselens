import { z } from 'zod';

export const profileSearchSchema = z.object({
  tab: z.enum(['profile', 'mail', 'calendar']).optional().catch(undefined),
  unitId: z.string().trim().min(1).max(200).optional().catch(undefined),
});

export function profileToolSearch(tab: 'mail' | 'calendar', unitId?: string) {
  return { to: tab === 'mail' ? '/demo-mail' as const : '/demo-calendar' as const, search: unitId ? { unitId } : {} };
}