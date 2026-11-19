export function accountAvatar(signedIn: boolean, name: string, metadata: Record<string, unknown> = {}) {
  const value = metadata['avatar_url'] ?? metadata['picture'];
  let photo: string | undefined;
  if (signedIn && typeof value === 'string') {
    try { const url = new URL(value); if (url.protocol === 'https:') photo = url.href; } catch { /* Invalid photos use initials. */ }
  }
  const initials = signedIn ? name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map(word => word.charAt(0)).join('').toUpperCase() || 'LL' : '';
  return { photo, initials };
}