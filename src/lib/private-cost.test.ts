import { describe, expect, it } from 'vitest';
import { emptyNotebook, extractDemoFees, mergeCostQuestions, missingCostQuestions, notebookSchema, privateCostEstimate, SAMPLE_TOUR_NOTES, type FeeAnswer } from './private-cost';
import type { CostProfile } from './types';
const profile: CostProfile = { rent: 1819, leaseMonths: 12, requiredFees: null, utilities: null, insurance: null, parking: 'unknown', petRent: 'unknown', credits: [], deposit: { refundable: null, nonrefundable: null } };
const answer: FeeAnswer = { amount: 35, frequency: 'monthly', dueAtMoveIn: true, refundable: null, quoteDate: '2026-11-19', conditions: '', quote: '$35 monthly amenity fee' };
describe('private unit costs', () => {
  it('extracts the exact sample with ambiguous parking and unresolved screening deposit', () => {
    const suggestions = extractDemoFees(SAMPLE_TOUR_NOTES);
    expect(suggestions).toHaveLength(3);
    expect(suggestions[0]).toMatchObject({ amount: 35, frequency: 'monthly', key: 'requiredFees' });
    expect(suggestions[1]).toMatchObject({ amount: 150, frequency: null, warning: 'Is this monthly or one-time?' });
    expect(suggestions[2]).toMatchObject({ amount: null, frequency: null, key: 'refundableDeposit' });
  });
  it('does not apply suggestions until confirmed and gives $1854 known monthly costs', () => {
    expect(privateCostEstimate(profile, emptyNotebook, false, false).cost.monthlyTotal).toBe(1819);
    const n = { questions: [{ id: 'fees', key: 'requiredFees' as const, text: 'Amenity fee?', answer }], notes: SAMPLE_TOUR_NOTES };
    const result = privateCostEstimate(profile, n, false, false);
    expect(result.cost.monthlyTotal).toBe(1854);
    expect(result.monthlyIncomplete).toBe(true);
    expect(result.moveInIncomplete).toBe(true);
    expect(profile.requiredFees).toBeNull();
  });
  it('replaces an existing fee once and recalculates edits and removals', () => {
    const known = { ...profile, requiredFees: 20 };
    const n = { questions: [{ id: 'fees', key: 'requiredFees' as const, text: 'Fees?', answer }], notes: '' };
    expect(privateCostEstimate(known, n, false, false).cost.monthlyTotal).toBe(1854);
    expect(privateCostEstimate(known, { ...n, questions: n.questions.map(q => ({ ...q, answer: { ...answer, amount: 40 } })) }, false, false).cost.monthlyTotal).toBe(1859);
    expect(privateCostEstimate(known, emptyNotebook, false, false).cost.monthlyTotal).toBe(1839);
  });
  it('counts one-time due charges and labels refundable deposit separately', () => {
    const n = { notes: '', questions: [{ id: 'd', key: 'refundableDeposit' as const, text: 'Deposit?', answer: { ...answer, amount: 500, frequency: 'one-time' as const, refundable: true } }] };
    const result = privateCostEstimate(profile, n, false, false);
    expect(result.cost.monthlyTotal).toBe(1819);
    expect(result.moveInKnown).toBe(2319);
    expect(result.refundableDue).toBe(500);
  });
  it('excludes opted-out parking and pet quotes and includes enabled recurring quotes', () => {
    const n = { notes: '', questions: [{ id: 'p', key: 'parking' as const, text: 'Parking?', answer: { ...answer, amount: 150 } }] };
    expect(privateCostEstimate(profile, n, false, false).cost.monthlyTotal).toBe(1819);
    expect(privateCostEstimate(profile, n, true, false).cost.monthlyTotal).toBe(1969);
    expect(missingCostQuestions(profile, false, false)).toHaveLength(5);
    expect(missingCostQuestions(profile, true, true)).toHaveLength(7);
  });
  it('skips duplicate questions, preserving answers and notes', () => {
    const incoming = missingCostQuestions(profile, true, true);
    const once = mergeCostQuestions(emptyNotebook, incoming);
    expect(mergeCostQuestions(once, incoming).questions).toHaveLength(7);
    const answered = { ...once, notes: 'Private', questions: once.questions.map(q => q.key === 'requiredFees' ? { ...q, answer } : q) };
    expect(mergeCostQuestions(answered, incoming)).toEqual(answered);
  });
  it('zero means a confirmed free fee, missing fields are not accepted', () => {
    expect(notebookSchema.safeParse({ notes: '', questions: [{ id: 'x', key: 'requiredFees', text: 'Fee?', answer: { ...answer, amount: 0 } }] }).success).toBe(true);
    expect(notebookSchema.safeParse({ notes: '', questions: [{ id: 'x', key: 'requiredFees', text: 'Fee?', answer: { amount: 0 } }] }).success).toBe(false);
  });
  it('does not infer amounts from ranges or conditional quotes', () => {
    expect(extractDemoFees('Parking is $100 to $150 monthly.')[0]?.amount).toBeNull();
    expect(extractDemoFees('Deposit is $500 subject to screening.')[0]?.amount).toBeNull();
  });
  it('rejects conditional confirmation and deposits without refundability', () => {
    expect(notebookSchema.safeParse({ notes: '', questions: [{ id: 'd', key: 'refundableDeposit', text: 'Deposit?', answer: { ...answer, frequency: 'one-time', conditions: 'Depends on screening', refundable: true } }] }).success).toBe(false);
    expect(notebookSchema.safeParse({ notes: '', questions: [{ id: 'd', key: 'refundableDeposit', text: 'Deposit?', answer: { ...answer, frequency: 'one-time' } }] }).success).toBe(false);
  });
});