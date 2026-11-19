import { describe, expect, it } from 'vitest';
import { accountAvatar } from './account-avatar';

describe('Account avatar fallback', () => {
  it('uses an available signed-in profile photo', () => expect(accountAvatar(true, 'Zara Holdaway', { avatar_url: 'https://example.com/avatar.jpg' }).photo).toBe('https://example.com/avatar.jpg'));
  it('uses signed-in initials when no photo exists', () => expect(accountAvatar(true, 'Zara Holdaway')).toEqual({ photo: undefined, initials: 'ZH' }));
  it('does not assign account initials or photos to guests', () => expect(accountAvatar(false, 'Guest renter', { picture: 'https://example.com/avatar.jpg' })).toEqual({ photo: undefined, initials: '' }));
  it('rejects unsafe photo URLs', () => expect(accountAvatar(true, 'Zara', { avatar_url: 'javascript:alert(1)' }).photo).toBeUndefined());
});