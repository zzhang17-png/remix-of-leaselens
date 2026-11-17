import { describe, expect, it } from 'vitest';
import { confirmedLocalSummary, groundExtraction, replySentences, sentQuestions, validateSavedAnalysis } from './gmail-analysis';
const body = 'Monthly rent is $2,400. Parking costs $150 per month. Noise levels may vary.\nOn Tuesday Alex wrote:\nIs the neighborhood safe?';
const questions = ['What is the monthly rent?', 'Is parking included?', 'Is it quiet?', 'Is the neighborhood safe?'];
const extraction = { details: [
  { sentenceId: 0, topic: 'Price', confidence: 'high', category: 'confirmed' },
  { sentenceId: 1, topic: 'Fees', confidence: 'high', category: 'fees' },
  { sentenceId: 2, topic: 'Noise', confidence: 'uncertain', category: 'confirmed' },
], answers: [{ questionId: 0, sentenceIds: [0] }, { questionId: 1, sentenceIds: [1] }, { questionId: 2, sentenceIds: [2] }, { questionId: 3, sentenceIds: [99] }] };
describe('real reply grounding', () => {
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