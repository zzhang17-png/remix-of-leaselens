import { describe, expect, it } from 'vitest';
import { addCostQuestions, costPresentation, openVerificationQuestions } from './cost-verification';
import { emptyMock } from './mock-tools';
import { defaultAssumptions } from './cost';
import type { CostProfile } from './types';

const profile: CostProfile = { rent: 2200, requiredFees: null, utilities: null, insurance: null, parking: 'unknown', petRent: 'unknown', leaseMonths: 12, credits: [], deposit: { refundable: null, nonrefundable: null } };

describe('cost summaries and shared verification', () => {
  it('keeps five missing costs separate from the only known base rent', () => {
    const result = costPresentation(profile);
    expect(result.monthlyLabel).toBe('Base rent');
    expect(result.cost.monthlyTotal).toBe(2200);
    expect(result.monthly[1]?.value).toBeNull();
    expect(result.moveInIncomplete).toBe(true);
    expect(result.questions).toHaveLength(5);
  });
  it('reserves zero for known charges and sums known fees', () => {
    const result = costPresentation({ ...profile, requiredFees: 50, utilities: 0, insurance: 20, deposit: { refundable: 500, nonrefundable: 0 } });
    expect(result.monthlyLabel).toBe('Known monthly costs');
    expect(result.cost.monthlyTotal).toBe(2270);
    expect(result.monthly[2]?.value).toBe(0);
    expect(result.moveInIncomplete).toBe(false);
    expect(result.moveInKnown).toBe(2770);
    expect(result.questions).toHaveLength(0);
  });
  it('includes unknown pet and parking questions only when toggled on', () => {
    const result = costPresentation(profile, { ...defaultAssumptions, petOn: true, parkingOn: true });
    expect(result.questions).toHaveLength(7);
    expect(result.monthly.slice(-2).map(row => row.value)).toEqual([null, null]);
    expect(costPresentation(profile).questions.some(row => row.label === 'Pet rent' || row.label === 'Parking rent')).toBe(false);
  });
  it('keeps personal overrides distinct and computes first-month discounted payment', () => {
    const result = costPresentation({ ...profile, credits: [{ month: 1, amount: 1100 }] }, { ...defaultAssumptions, overrides: { requiredFees: 50 } });
    expect(result.cost.totalCredits).toBe(1100);
    expect(result.cost.leaseAverage).toBeCloseTo(2250 - 1100 / 12);
    expect(result.moveInKnown).toBe(1150);
    expect(result.varies).toBe(true);
    expect(costPresentation(profile).varies).toBe(false);
  });
  it('adds one question per cost, skips duplicates including answered items, and isolates units', () => {
    const requested = costPresentation(profile).questions;
    const once = addCostQuestions(emptyMock, 'unit-a', requested);
    expect(once.items).toHaveLength(5);
    const answered = { ...once, items: once.items.map(item => ({ ...item, status: 'Answered' as const })) };
    expect(addCostQuestions(answered, 'unit-a', requested)).toBe(answered);
    expect(addCostQuestions(once, 'unit-b', requested).items).toHaveLength(10);
    expect(once.visits).toEqual([]);
    expect(once.threads).toEqual([]);
  });
  it('tour questions reflect removal and status changes from the same list', () => {
    const saved = addCostQuestions(emptyMock, 'unit-a', costPresentation(profile).questions);
    const first = saved.items[0];
    if (!first) throw new Error('Expected a question');
    const changed = { ...saved, items: saved.items.slice(1).map((item, i) => ({ ...item, status: i === 0 ? 'Answered' as const : 'Needs Follow-Up' as const })) };
    expect(openVerificationQuestions(changed, 'unit-a')).toHaveLength(3);
    expect(openVerificationQuestions(changed, 'unit-a').some(item => item.id === first.id)).toBe(false);
    expect(openVerificationQuestions(changed, 'unit-b')).toEqual([]);
  });
});