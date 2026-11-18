import { describe, expect, it } from 'vitest';
import { clearedChatRecord, clearedStoredPreferences, clearedOnboardingRecord } from './privacy-data';
import { emptyCriteria } from './apartment-search';
import { defaultPreferences } from './data';
describe('scoped privacy clearing', () => {
  it('empties messages, extracted criteria and recommendation history', () => { const cleared = clearedChatRecord(); expect(cleared.messages).toEqual([]); expect(cleared.criteria).toEqual(emptyCriteria); expect(cleared.recommendationIds).toEqual([]); });
  it('clears only stored search preferences and preserves saved, compare and cost data', () => { const state = { preferences: { budget: 3100 }, saved: [{unitId:'test'}], compare:['test'], costAssumptions:{test:{parkingOn:true}}, verification:['noise'] }; const cleared = clearedStoredPreferences(state); expect(cleared.preferences).toEqual(defaultPreferences); expect(cleared.saved).toEqual([{unitId:'test'}]); expect(cleared.compare).toEqual(['test']); expect(cleared.costAssumptions).toEqual({test:{parkingOn:true}}); expect(cleared.verification).toEqual(['noise']); });
  it('clears onboarding values without resetting the completed journey', () => { expect(clearedOnboardingRecord()).toEqual({completed:true,preferences:emptyCriteria}); });
});