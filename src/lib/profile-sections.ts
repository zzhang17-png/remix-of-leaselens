import { z } from 'zod';

export const profileSectionsSchema = z.object({ section: z.string().optional() });
export function profileSection(value?: string): 'Saved' | 'Tours & Notes' | 'Preferences' {
  return value === 'preferences' ? 'Preferences' : value === 'tours' ? 'Tours & Notes' : 'Saved';
}