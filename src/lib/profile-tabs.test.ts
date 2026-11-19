import { describe, expect, it } from 'vitest';
import { profileSearchSchema, profileToolSearch } from './profile-tabs';

describe('Profile tool destinations', () => {
  it('keeps Mail under Profile with the selected unit', () => {
    expect(profileToolSearch('mail', 'dtla-ava-little-tokyo-00a-a518')).toEqual({ tab: 'mail', unitId: 'dtla-ava-little-tokyo-00a-a518' });
  });
  it('keeps Calendar under Profile without inventing a unit', () => {
    expect(profileToolSearch('calendar')).toEqual({ tab: 'calendar' });
  });
  it('falls back to existing Profile content for invalid tabs', () => {
    expect(profileSearchSchema.parse({ tab: 'inbox' }).tab).toBeUndefined();
  });
});