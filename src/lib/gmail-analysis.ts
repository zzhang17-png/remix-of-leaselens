import { z } from 'zod';

export const TOPICS = ['Price', 'Availability', 'Fees', 'Conditions', 'Pets', 'Parking', 'Safety', 'Noise', 'Neighborhood', 'Other'] as const;
export const analysisRequestSchema = z.object({ receiptId: z.string().uuid(), replyId: z.string().regex(/^[a-zA-Z0-9_-]{1,200}$/), consent: z.literal(true) }).strict();
export const extractionSchema = z.object({
  details: z.array(z.object({ sentenceId: z.number().int().nonnegative(), topic: z.enum(TOPICS), confidence: z.enum(['high', 'uncertain']), category: z.enum(['confirmed', 'fees']) }).strict()).max(80),
  answers: z.array(z.object({ questionId: z.number().int().nonnegative(), sentenceIds: z.array(z.number().int().nonnegative()).min(1).max(80) }).strict()).max(80),
}).strict();
export const extractionJsonSchema = {
  type: 'object', additionalProperties: false, required: ['details', 'answers'], properties: {
    details: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['sentenceId', 'topic', 'confidence', 'category'], properties: {
      sentenceId: { type: 'integer' }, topic: { type: 'string', enum: [...TOPICS] }, confidence: { type: 'string', enum: ['high', 'uncertain'] }, category: { type: 'string', enum: ['confirmed', 'fees'] },
    } } },
    answers: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['questionId', 'sentenceIds'], properties: {
      questionId: { type: 'integer' }, sentenceIds: { type: 'array', items: { type: 'integer' } },
    } } },
  },
};
export type ReplyDetail = { sentenceId: number; topic: typeof TOPICS[number]; category: 'confirmed' | 'fees'; confidence: 'high' | 'uncertain'; evidence: string };
export type ReplyAnalysis = { details: ReplyDetail[]; unanswered: string[]; questions: string[]; sourceBody: string; correction: string; generatedAt: string };

// Quoted history is not a new statement by the reply author.
export function replySentences(body: string): string[] {
  const authored = body.split(/\n(?:On .{1,300}wrote:|From:|[- ]*(?:Original Message|Forwarded message)[- ]*)/i)[0] ?? '';
  return authored.split('\n').filter(line => !/^\s*>/.test(line)).join('\n').match(/[^\n]+(?:\n|$)/g)?.flatMap(line => line.trim().split(/(?<=[.!?])\s+(?=[A-Z])/)).map(s => s.trim()).filter(Boolean) ?? [];
}
export function sentQuestions(body: string): string[] {
  return (body.match(/[^\n.!?]*\?/g) ?? []).map(q => q.trim()).filter(Boolean).slice(0, 80);
}
export function groundExtraction(raw: unknown, sourceBody: string, questions: string[], generatedAt: string): ReplyAnalysis {
  const extraction = extractionSchema.parse(raw);
  const sentences = replySentences(sourceBody);
  const seen = new Set<number>();
  const details = extraction.details.flatMap(detail => {
    const evidence = sentences[detail.sentenceId];
    if (!evidence || seen.has(detail.sentenceId)) return [];
    seen.add(detail.sentenceId);
    return [{ ...detail, evidence }];
  });
  // Without any confident evidence, nothing may be marked answered.
  const confident = new Set(details.filter(d => d.confidence === 'high').map(d => d.sentenceId));
  const answered = new Set(extraction.answers.filter(a => questions[a.questionId] && a.sentenceIds.every(id => confident.has(id))).map(a => a.questionId));
  return { details, unanswered: questions.filter((_, i) => !answered.has(i)), questions, sourceBody, correction: '', generatedAt };
}
export const savedAnalysisSchema = z.object({
  details: z.array(z.object({ sentenceId: z.number().int().nonnegative(), topic: z.enum(TOPICS), category: z.enum(['confirmed', 'fees']), confidence: z.enum(['high', 'uncertain']), evidence: z.string() }).strict()).max(80),
  unanswered: z.array(z.string()).max(80), questions: z.array(z.string()).max(80), sourceBody: z.string().max(50000), correction: z.string().max(4000), generatedAt: z.string(),
}).strict();
export function validateSavedAnalysis(value: unknown, body: string): ReplyAnalysis {
  const parsed = savedAnalysisSchema.parse(value); const sentences = replySentences(body);
  if (parsed.sourceBody !== body || parsed.details.some(d => sentences[d.sentenceId] !== d.evidence) || parsed.unanswered.some(q => !parsed.questions.includes(q))) throw new Error('Summary evidence does not match this reply.');
  return parsed;
}
export function confirmedLocalSummary(value: unknown, body: string, confirmed: boolean): ReplyAnalysis {
  if (!confirmed) throw new Error('Confirm before saving extracted information.');
  return validateSavedAnalysis(value, body);
}
export function recommendedReplyStep(analysis: ReplyAnalysis): string {
  if (analysis.unanswered.length) return 'Ask the leasing office to answer the unanswered questions in writing before making a decision.';
  if (analysis.details.some(d => d.confidence === 'uncertain')) return 'Ask the leasing office to clarify the unverified statements in writing.';
  return 'Review the quoted statements and request written clarification of any fees or conditions before making a decision.';
}