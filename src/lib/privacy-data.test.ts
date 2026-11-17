import { describe, expect, it } from 'vitest';
import { emptyCriteria } from './apartment-search';
import { emptyConversation } from './conversation-engine';
import { clearProfilePreferences, withoutChatHistory, withoutSearchPreferences } from './privacy-data';

describe('scoped privacy deletion', () => {
  const record = { messages: [{ role: 'user', text: 'Under $2250' }], recommendationIds: ['dtla-pegasus'], criteria: { ...emptyCriteria, budget: 2250 }, preferences: { ...emptyConversation, budgetConfirmed: true }, saved: ['dtla-pegasus'], assumptions: { parkingOn: true } };
  it('clears chat messages and recommendation IDs without clearing current preferences or saved apartments', () => {
    const cleared = withoutChatHistory(record);
    expect(cleared.messages).toEqual([]);
    expect(cleared.recommendationIds).toEqual([]);
    expect(cleared.criteria.budget).toBe(2250);
    expect(cleared.saved).toEqual(['dtla-pegasus']);
    expect(cleared.assumptions).toEqual({ parkingOn: true });
    expect(record.messages).toHaveLength(1);
  });
  it('clears current search preferences without claiming historical messages or saved homes are deleted', () => {
    const cleared = withoutSearchPreferences(record);
    expect(cleared.criteria).toEqual(emptyCriteria);
    expect(cleared.preferences).toEqual(emptyConversation);
    expect(cleared.messages).toEqual(record.messages);
    expect(cleared.saved).toEqual(['dtla-pegasus']);
  });
  it('clears browser profile preferences and location while preserving onboarding completion and other data', async () => {
    const values = new Map([['journey', 'old'], ['lease-lens-discover-location-v1', 'Arts District'], ['lease-lens-v1', 'saved homes']]);
    await clearProfilePreferences({ setItem: (k, v) => { values.set(k, v); }, removeItem: k => { values.delete(k); } }, 'journey');
    expect(JSON.parse(values.get('journey') ?? '{}')).toEqual({ completed: true, preferences: emptyCriteria });
    expect(values.has('lease-lens-discover-location-v1')).toBe(false);
    expect(values.get('lease-lens-v1')).toBe('saved homes');
  });
  it('does not touch browser preferences when the account clear fails', async () => {
    const writes: string[] = [];
    await expect(clearProfilePreferences({ setItem: k => { writes.push(k); }, removeItem: k => { writes.push(k); } }, 'journey', async () => { throw new Error('Account clear failed'); })).rejects.toThrow('Account clear failed');
    expect(writes).toEqual([]);
  });
  it('waits for account clearing before clearing browser preferences', async () => {
    const steps: string[] = [];
    await clearProfilePreferences({ setItem: () => { steps.push('browser'); }, removeItem: () => { steps.push('location'); } }, 'journey', async () => { steps.push('account'); });
    expect(steps).toEqual(['account', 'browser', 'location']);
  });
  it('reports partial failure instead of success when browser storage fails after account deletion', async () => {
    await expect(clearProfilePreferences({ setItem: () => { throw new Error('Blocked'); }, removeItem: () => {} }, 'journey', async () => {})).rejects.toThrow('Account preferences were cleared, but browser preferences could not be cleared');
  });
});