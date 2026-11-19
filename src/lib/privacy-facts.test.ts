import { describe, expect, it } from 'vitest';
import { privacyAnswerSchema, privacyModelInput, privacyQuestionSchema } from './privacy-facts';
describe('privacy AI request isolation', () => {
  it('sends only the current trimmed question', () => {
    expect(privacyModelInput('  Does clearing chat delete my profile?  ')).toEqual([{ role: 'user', content: 'Does clearing chat delete my profile?' }]);
    expect(privacyQuestionSchema.safeParse({ question: 'Privacy?', profile: { name: 'private' } }).success).toBe(false);
  });
  it('rejects unrecognized sources and empty answers', () => {
    expect(privacyAnswerSchema.safeParse({ answer: 'Unsupported', sources: ['invented'] }).success).toBe(false);
    expect(privacyAnswerSchema.safeParse({ answer: '', sources: ['removal'] }).success).toBe(false);
    expect(privacyAnswerSchema.parse({ answer: 'Profile records remain.', sources: ['removal'] }).sources).toEqual(['removal']);
  });
});