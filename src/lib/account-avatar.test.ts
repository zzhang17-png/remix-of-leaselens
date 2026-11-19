import { describe, expect, it } from 'vitest';
import { accountAvatar, renterDisplayName } from './account-avatar';

describe('Account avatar fallback', () => {
  it('uses an available signed-in profile photo', () => expect(accountAvatar(true, 'Zara Holdaway', { avatar_url: 'https://example.com/avatar.jpg' }).photo).toBe('https://example.com/avatar.jpg'));
  it('uses signed-in initials when no photo exists', () => expect(accountAvatar(true, 'Zara Holdaway')).toEqual({ photo: undefined, initials: 'ZH' }));
  it('does not assign account initials or photos to guests', () => expect(accountAvatar(false, 'Guest renter', { picture: 'https://example.com/avatar.jpg' })).toEqual({ photo: undefined, initials: '' }));
  it('rejects unsafe photo URLs', () => expect(accountAvatar(true, 'Zara', { avatar_url: 'javascript:alert(1)' }).photo).toBeUndefined());
});

describe('Renter display name', () => {
  const user = { email: 'zara@example.com', user_metadata: { display_name: 'Zara from metadata' } };
  it('uses the saved display name first', () => expect(renterDisplayName(user, 'Zara Holdaway')).toBe('Zara Holdaway'));
  it('falls back to signup or provider metadata', () => expect(renterDisplayName(user)).toBe('Zara from metadata'));
  it('falls back to email instead of guest wording', () => expect(renterDisplayName({ email: 'zara@example.com' })).toBe('zara@example.com'));
  it('ignores a stale guest placeholder saved on an authenticated profile', () => expect(renterDisplayName({ email: 'zara@example.com' }, 'Guest renter')).toBe('zara@example.com'));
  it('uses guest wording only without a user', () => expect(renterDisplayName(null, 'Previous user')).toBe('Guest renter'));
});