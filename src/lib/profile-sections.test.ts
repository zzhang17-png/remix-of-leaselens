import { describe, expect, it } from 'vitest';
import { profileSection, profileSectionsSchema } from './profile-sections';

describe('Profile shortcuts to existing sections', () => {
  it('opens the existing Preferences section', () => expect(profileSection(profileSectionsSchema.parse({ section: 'preferences' }).section)).toBe('Preferences'));
  it('opens the existing Tours & Notes section', () => expect(profileSection(profileSectionsSchema.parse({ section: 'tours' }).section)).toBe('Tours & Notes'));
  it('keeps legacy My Space URLs displaying the existing saved state', () => expect(profileSection(profileSectionsSchema.parse({}).section)).toBe('Saved'));
});