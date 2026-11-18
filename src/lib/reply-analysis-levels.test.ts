import { describe, expect, it } from 'vitest';
import { exactReplySentences, fallbackReply, groundLiveReply } from './reply-analysis-levels';
import { groundExtraction, confirmedLocalSummary } from './gmail-analysis';
const body = 'Demo only. Pets are allowed with a $500 deposit and $50 in\nmonthly pet rent. A tour is offered Saturday, November 21, 2026, from 2:00 to 2:30 PM. Parking is $150 monthly and the amenity and service fee is $75 monthly. Utilities are separate and depend on usage. We can’t guarantee nighttime noise. We recommend visiting in the evening.\n\nBest,\nOffice\nOn Tuesday Maya wrote:\nParking is free.';
describe('two-level reply analysis', () => {
  it('empty evidence for an unanswered question cannot reject valid details or count as answered', () => {
    const result = groundExtraction({ details: [{ sentenceId: 0, topic: 'Price', category: 'confirmed', confidence: 'high' }], answers: [{ questionId: 0, sentenceIds: [] }] }, 'Rent is $2,400.', ['Nighttime noise conditions'], '');
    expect(result.details).toHaveLength(1);
    expect(result.unanswered).toEqual(['Nighttime noise conditions']);
  });
  it('only exact original quotes and exact claim excerpts survive, including soft line breaks', () => {
    const evidence = exactReplySentences(body)[1];
    const row = { sentenceId: 1, topic: 'Pets', category: 'confirmed', confidence: 'high', claim: 'Pets are allowed', evidence, sourceLabel: 'Demo-provided — not independently verified.' };
    const result = groundLiveReply({ details: [row], answers: [{ questionId: 0, sentenceIds: [] }] }, body, ['Noise?'], '');
    expect(result.details[0]?.evidence).toContain('$50 in\nmonthly');
    expect(result.details[0]?.sourceLabel).toBe('Demo-provided — not independently verified');
    expect(() => groundLiveReply({ details: [{ ...row, evidence: 'Pets are allowed with $0 deposit.' }], answers: [] }, body, [], '')).toThrow();
    expect(() => groundLiveReply({ details: [{ ...row, claim: 'Pets are free' }], answers: [] }, body, [], '')).toThrow();
  });
  it('fallback preserves all explicit demo fees, utilities and full tour range without quoted-history facts', () => {
    const result = fallbackReply(body, ['Noise?', 'Complete recurring fees'], '', 'Live unavailable');
    const text = result.details.map(d => d.evidence).join(' ');
    for (const amount of ['$500', '$50', '$150', '$75']) expect(text).toContain(amount);
    expect(text).toContain('Saturday, November 21, 2026, from 2:00 to 2:30 PM');
    expect(text).toContain('Utilities are separate and depend on usage');
    expect(text).not.toContain('Parking is free');
    expect(result.details.filter(d => d.topic === 'Noise').every(d => d.confidence === 'uncertain')).toBe(true);
    expect(result.details.some(d => /evening/.test(d.evidence))).toBe(true);
    expect(result.method).toBe('fallback');
    expect(result.unanswered).toEqual(['Noise?', 'Complete recurring fees']);
    expect(() => confirmedLocalSummary(result, body, false)).toThrow('Confirm');
    expect(confirmedLocalSummary(result, body, true)).toEqual(result);
  });
  it('does not invent fees or policies from greetings', () => {
    expect(fallbackReply('Hello! Thank you for contacting us.', [], '', '').details).toEqual([]);
  });
});