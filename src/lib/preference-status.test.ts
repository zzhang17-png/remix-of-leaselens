import { describe, expect, it } from 'vitest';
import { emptyCriteria } from './apartment-search';
import { preferenceStatus, zeroMatchAdjustments } from './preference-status';
import { units } from './data';

describe('preference status', () => {
  it('labels unknown pet policy as needing confirmation, never confirmed', () => {
    const unit = { ...units[0]!, petPolicy: 'unknown' };
    const s = preferenceStatus(unit, { ...emptyCriteria, pet: 'pet-friendly' });
    expect(s.needsConfirmation).toContain('Pet policy needs confirmation');
    expect(s.confirmed.some(x => x.startsWith('Pets'))).toBe(false);
  });
  it('marks over-budget as unmet', () => {
    expect(preferenceStatus(units[0]!, { ...emptyCriteria, budget: 100 }).unmet.length).toBe(1);
  });
  it('suggests a budget increase when budget alone blocks results', () => {
    const adj = zeroMatchAdjustments(units, { ...emptyCriteria, budget: 100 });
    const b = adj.find(a => a.key === 'budget');
    expect(b?.count).toBeGreaterThan(0);
    expect(b!.apply({ ...emptyCriteria, budget: 100 }).budget).toBeGreaterThan(100);
  });
});
