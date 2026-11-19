import { describe, expect, it } from 'vitest';
import { profileSearchSchema, profileToolSearch } from './profile-tabs';

describe('Profile tool destinations', () => {
  it('opens the separate Mail page with the selected unit', () => {
    expect(profileToolSearch('mail', 'dtla-ava-little-tokyo-00a-a518')).toEqual({ to: '/demo-mail', search: { unitId: 'dtla-ava-little-tokyo-00a-a518' } });
  });
  it('opens the separate Calendar page without inventing a unit', () => {
    expect(profileToolSearch('calendar')).toEqual({ to: '/demo-calendar', search: {} });
  });
  it('falls back to existing Profile content for invalid tabs', () => {
    expect(profileSearchSchema.parse({ tab: 'inbox' }).tab).toBeUndefined();
  });
});