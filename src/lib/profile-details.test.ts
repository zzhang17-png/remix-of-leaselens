import { describe, expect, it } from 'vitest';
import { profileDetailsSchema } from './profile-details';

describe('Profile details', () => {
  it('accepts a display name, HTTPS photo and short bio', () => {
    expect(profileDetailsSchema.parse({ name: ' Zara ', photo: 'https://example.com/photo.jpg', bio: ' Looking for light and quiet. ' })).toEqual({ name: 'Zara', photo: 'https://example.com/photo.jpg', bio: 'Looking for light and quiet.' });
  });

  it('allows the optional photo and bio to be cleared', () => {
    expect(profileDetailsSchema.parse({ name: 'Zara', photo: '', bio: '' })).toEqual({ name: 'Zara', photo: '', bio: '' });
  });

  it('rejects unsafe photo URLs and bios over 240 characters', () => {
    expect(profileDetailsSchema.safeParse({ name: 'Zara', photo: 'javascript:alert(1)', bio: '' }).success).toBe(false);
    expect(profileDetailsSchema.safeParse({ name: 'Zara', photo: '', bio: 'x'.repeat(241) }).success).toBe(false);
  });
});
