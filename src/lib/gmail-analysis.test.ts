import { describe, expect, it } from 'vitest';
import { confirmedLocalSummary, groundExtraction, replySentences, replySourceLabel, recommendedReplyStep, sentQuestions, validateSavedAnalysis } from './gmail-analysis';
const body = 'Monthly rent is $2,400. Parking costs $150 per month. Noise levels may vary.\nOn Tuesday Alex wrote:\nIs the neighborhood safe?';
const questions = ['What is the monthly rent?', 'Is parking included?', 'Is it quiet?', 'Is the neighborhood safe?'];
const extraction = { details: [
  { sentenceId: 0, topic: 'Price', confidence: 'high', category: 'confirmed' },
  { sentenceId: 1, topic: 'Fees', confidence: 'high', category: 'fees' },
  { sentenceId: 2, topic: 'Noise', confidence: 'uncertain', category: 'confirmed' },
], answers: [{ questionId: 0, sentenceIds: [0] }, { questionId: 1, sentenceIds: [1] }, { questionId: 2, sentenceIds: [2] }, { questionId: 3, sentenceIds: [99] }] };
describe('real reply grounding', () => {
  it('reconstructs soft-wrapped dollar amounts, full tour ranges and utilities without signatures or quoted inquiry', () => {
    const wrapped = 'For this test scenario, pets are allowed with a $500 deposit and $50 in\nmonthly pet rent.\nThe unit is still available, and we can offer a tour on\nSaturday, November 21, 2026, from 2:00 to 2:30 PM.\nUtilities would\nbe separate and depend on usage.\n\nBest,\nLeasing Office\nOn Tuesday Maya\nwrote:\nIs parking free?';
    expect(replySentences(wrapped)).toEqual(['For this test scenario, pets are allowed with a $500 deposit and $50 in monthly pet rent.', 'The unit is still available, and we can offer a tour on Saturday, November 21, 2026, from 2:00 to 2:30 PM.', 'Utilities would be separate and depend on usage.']);
  });
  it('demo disclaimers change provenance but preserve all explicit policy and fee evidence', () => {
    const source = 'For the demo only, not actual policies. Pets are allowed with a $500 deposit and $50 monthly pet rent. Parking is $150 monthly with a $75 monthly amenity and service fee. Utilities are separate based on usage.';
    const rows = [{ sentenceId: 1, topic: 'Pets', category: 'confirmed', confidence: 'high' }, { sentenceId: 1, topic: 'Pets', category: 'fees', confidence: 'high' }, { sentenceId: 2, topic: 'Fees', category: 'fees', confidence: 'high' }, { sentenceId: 3, topic: 'Conditions', category: 'confirmed', confidence: 'high' }, { sentenceId: 3, topic: 'Conditions', category: 'fees', confidence: 'high' }];
    const result = groundExtraction({ details: rows, answers: [] }, source, [], '');
    expect(replySourceLabel(source)).toBe('Demo-provided — not independently verified');
    expect(result.details).toHaveLength(5);
    expect(result.details.filter(d => d.category === 'fees').map(d => d.evidence)).toEqual(['Pets are allowed with a $500 deposit and $50 monthly pet rent.', 'Parking is $150 monthly with a $75 monthly amenity and service fee.', 'Utilities are separate based on usage.']);
  });
  it('detects original bullet confirmation requests without requiring question marks', () => {
    expect(sentQuestions('Hello,\nCould you please confirm:\n• Pets allowed\n• Complete recurring fees\n• Nighttime noise conditions\n\nThank you!')).toEqual(['Pets allowed', 'Complete recurring fees', 'Nighttime noise conditions']);
  });
  it('a refusal to guarantee nighttime noise cannot become a confident answer', () => {
    const source = 'We can’t guarantee the nighttime noise level because it can change depending on the day.';
    const result = groundExtraction({ details: [{ sentenceId: 0, topic: 'Noise', confidence: 'high', category: 'confirmed' }], answers: [{ questionId: 0, sentenceIds: [0] }] }, source, ['Nighttime noise conditions'], '');
    expect(result.details[0]?.confidence).toBe('uncertain');
    expect(result.unanswered).toEqual(['Nighttime noise conditions']);
  });
  it('tour guidance requires review, nighttime-noise checklist and confirmation, without initiating events', () => {
    const result = groundExtraction({ details: [{ sentenceId: 0, topic: 'Availability', confidence: 'high', category: 'confirmed' }], answers: [] }, 'We offer a tour Saturday, November 21, 2026, from 2:00 to 2:30 PM.', ['Nighttime noise conditions'], '');
    expect(recommendedReplyStep(result)).toBe('Review the proposed tour details. Add nighttime noise to the tour checklist. Confirm before adding the tour to Google Calendar.');
  });
  it('rejects old cached sentence IDs after the extraction logic changes', () => {
    const { version, ...old } = groundExtraction(extraction, body, questions, '');
    expect(version).toBe(2);
    expect(() => validateSavedAnalysis(old, body)).toThrow();
  });
  it('every extracted claim is the exact original supporting sentence with concrete prices intact', () => {
    const result = groundExtraction(extraction, body, questions, '2026-11-17');
    expect(result.details.map(d => d.evidence)).toEqual(['Monthly rent is $2,400.', 'Parking costs $150 per month.', 'Noise levels may vary.']);
  });
  it('unanswered and uncertain details cannot be promoted by missing or uncertain supporting evidence', () => {
    const result = groundExtraction(extraction, body, questions, '2026-11-17');
    expect(result.unanswered).toEqual(['Is it quiet?', 'Is the neighborhood safe?']);
    expect(result.details[2]?.confidence).toBe('uncertain');
  });
  it('never invents missing prices, policies or availability in an empty reply', () => {
    expect(groundExtraction({ details: [], answers: [] }, 'Thanks for your inquiry.', questions, '').details).toEqual([]);
    expect(groundExtraction({ details: [], answers: [] }, 'Thanks for your inquiry.', questions, '').unanswered).toEqual(questions);
  });
  it('quoted sent email and original message history cannot be used as reply facts', () => {
    expect(replySentences('Please contact us.\n> Rent is $1,000.\n-----Original Message-----\nPets are allowed.')).toEqual(['Please contact us.']);
    expect(groundExtraction({ details: [{ sentenceId: 3, topic: 'Safety', confidence: 'high', category: 'confirmed' }], answers: [] }, body, [], '').details).toEqual([]);
  });
  it('the sent message is used only to identify questions', () => {
    expect(sentQuestions('Hello!\nWhat is the rent?\nIs parking included?\nThank you.')).toEqual(['What is the rent?', 'Is parking included?']);
  });
  it('requires explicit confirmation before saving any extraction', () => {
    const result = groundExtraction(extraction, body, questions, '2026-11-17');
    expect(() => confirmedLocalSummary(result, body, false)).toThrow('Confirm');
    expect(confirmedLocalSummary(result, body, true)).toEqual(result);
  });
  it('user corrections remain separate notes and cannot alter original evidence', () => {
    const result = { ...groundExtraction(extraction, body, questions, ''), correction: 'Please clarify parking.', details: [] };
    expect(validateSavedAnalysis(result, body).correction).toBe('Please clarify parking.');
    const corrupted = { ...result, details: [{ ...extraction.details[0], evidence: 'Rent is $1,000.' }] };
    expect(() => validateSavedAnalysis(corrupted, body)).toThrow();
  });
  it('rejects stale summaries against a different original reply', () => {
    expect(() => validateSavedAnalysis(groundExtraction(extraction, body, questions, ''), 'Updated reply.')).toThrow();
  });
});