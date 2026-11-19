import { describe, expect, it } from 'vitest';
import { clearedChatRecord, clearedOnboardingRecord, clearedStoredPreferences } from './privacy-data';
import { emptyCriteria } from './apartment-search';
import { emptyConversation } from './conversation-engine';
import { defaultPreferences } from './data';
describe('scoped privacy removal', () => {
  it('resets only stored preferences, preserving shortlist, costs, sunlight and receipts', () => {
    const original = { preferences: { budget: 2200 }, saved: ['unit-a'], compare: ['unit-b'], costAssumptions: { rent: 2300 }, sunScenarios: { time: 12 }, receipts: ['gmail-1'], notes: ['keep'] };
    expect(clearedStoredPreferences(original)).toEqual({ ...original, preferences: defaultPreferences });
    expect(original.preferences).toEqual({ budget: 2200 });
  });
  it('clears messages, conversation preferences and recommendations, not to profile defaults', () => {
    expect(clearedChatRecord()).toEqual({ messages: [], criteria: emptyCriteria, preferences: emptyConversation, recommendationIds: [] });
  });
  it('keeps onboarding completed with empty preferences', () => {
    expect(clearedOnboardingRecord()).toEqual({ completed: true, preferences: emptyCriteria });
  });
});