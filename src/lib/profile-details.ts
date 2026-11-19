import { z } from 'zod';

function isHttpsOrEmpty(value: string) {
  if (!value) return true;
  try {
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
}

export const profileDetailsSchema = z.object({
  name: z.string().trim().min(1, 'Enter a display name.').max(80, 'Keep your display name under 80 characters.'),
  photo: z.string().trim().max(2000, 'The photo URL is too long.').refine(isHttpsOrEmpty, 'Use an HTTPS image URL or leave the photo blank.'),
  bio: z.string().trim().max(240, 'Keep your bio to 240 characters or fewer.'),
});

export type ProfileDetails = z.infer<typeof profileDetailsSchema>;
