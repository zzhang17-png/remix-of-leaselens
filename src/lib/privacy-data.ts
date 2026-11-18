import { defaultPreferences } from './data';
import { emptyCriteria } from './apartment-search';
import { emptyConversation } from './conversation-engine';
export const CHAT_STORAGE_KEY = 'lease-lens-ai-search-v1';
export function clearedChatRecord() { return { messages: [], criteria: emptyCriteria, preferences: emptyConversation, recommendationIds: [] }; }
export function clearedStoredPreferences<T extends { preferences: unknown }>(state: T): T { return { ...state, preferences: defaultPreferences }; }
export function clearedOnboardingRecord() { return { completed: true, preferences: emptyCriteria }; }