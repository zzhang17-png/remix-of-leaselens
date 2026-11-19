type AccountIdentity = {
  email?: string | null;
  user_metadata?: Record<string, unknown>;
};

function textValue(value: unknown) {
  return typeof value === 'string' && value.trim() ? value.trim() : '';
}

function meaningfulName(value: unknown) {
  const text = textValue(value);
  return text.toLowerCase() === 'guest renter' ? '' : text;
}

/** Saved profile names win, then signup/provider metadata, then the account email. */
export function renterDisplayName(user: AccountIdentity | null, savedName?: unknown) {
  if (!user) return 'Guest renter';
  const metadata = user.user_metadata ?? {};
  return meaningfulName(savedName)
    || meaningfulName(metadata['display_name'])
    || meaningfulName(metadata['full_name'])
    || meaningfulName(metadata['name'])
    || textValue(user.email)
    || 'Lease Lens renter';
}

export function accountAvatar(signedIn: boolean, name: string, metadata: Record<string, unknown> = {}) {
  const value = metadata['avatar_url'] ?? metadata['picture'];
  let photo: string | undefined;
  if (signedIn && typeof value === 'string') {
    try { const url = new URL(value); if (url.protocol === 'https:') photo = url.href; } catch { /* Invalid photos use initials. */ }
  }
  const initials = signedIn ? name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map(word => word.charAt(0)).join('').toUpperCase() || 'LL' : '';
  return { photo, initials };
}