import { emptyCriteria } from './apartment-search';
import { emptyConversation } from './conversation-engine';

export const CHAT_STORAGE_KEY = 'lease-lens-ai-search-v1';
export const PREFERENCES_CLEARED_EVENT = 'lease-lens-preferences-cleared';

/** Keep current search settings, but discard message-bound history and results. */
export function withoutChatHistory<T extends { messages: unknown[]; recommendationIds: string[] }>(record: T): T {
  return { ...record, messages: [], recommendationIds: [] };
}

/** Historical messages remain until the renter separately clears chat history. */
export function withoutSearchPreferences<T extends { criteria: unknown; preferences: unknown }>(record: T) {
  return { ...record, criteria: emptyCriteria, preferences: emptyConversation };
}

export async function clearProfilePreferences(
  storage: Pick<Storage, 'setItem' | 'removeItem'>,
  journeyKey: string,
  clearAccount?: () => Promise<void>,
) {
  // Do not report a local-only clear as a successful account clear.
  if (clearAccount) await clearAccount();
  try {
    storage.setItem(journeyKey, JSON.stringify({ completed: true, preferences: emptyCriteria }));
    storage.removeItem('lease-lens-discover-location-v1');
  } catch {
    throw new Error(clearAccount
      ? 'Account preferences were cleared, but browser preferences could not be cleared. Close other tabs and try again.'
      : 'Browser preferences could not be cleared. Nothing is confirmed deleted; try again.');
  }
}