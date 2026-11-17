import { describe, expect, it } from 'vitest';
import { privacyQuestionSchema, privacyAnswerSchema, privacyModelInput } from './privacy-facts';

describe('privacy assistant boundaries', () => {
  it('accepts only the privacy question, not profile or apartment chat data', () => {
    expect(privacyQuestionSchema.safeParse({ question: 'Where is my chat stored?', profile: { budget: 2250 } }).success).toBe(false);
    expect(privacyModelInput(' Where is my chat stored? ')).toEqual([{ role: 'user', content: 'Where is my chat stored?' }]);
  });
  it('rejects empty or excessive questions', () => {
    expect(privacyQuestionSchema.safeParse({ question: ' ' }).success).toBe(false);
    expect(privacyQuestionSchema.safeParse({ question: 'a'.repeat(1201) }).success).toBe(false);
  });
  it('requires references to verified public facts', () => {
    expect(privacyAnswerSchema.safeParse({ answer: 'Unknown', sources: ['invented-policy'] }).success).toBe(false);
    expect(privacyAnswerSchema.safeParse({ answer: 'Unknown', sources: [] }).success).toBe(false);
    expect(privacyAnswerSchema.safeParse({ answer: 'Unknown', sources: ['limits'] }).success).toBe(true);
  });
});