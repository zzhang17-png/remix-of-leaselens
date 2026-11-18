import { z } from 'zod';

export const TOPICS = ['Price', 'Availability', 'Fees', 'Conditions', 'Pets', 'Parking', 'Safety', 'Noise', 'Neighborhood', 'Other'] as const;
export const analysisRequestSchema = z.object({ receiptId: z.string().uuid(), replyId: z.string().regex(/^[a-zA-Z0-9_-]{1,200}$/), consent: z.literal(true) }).strict();
export const extractionSchema = z.object({
  details: z.array(z.object({ sentenceId: z.number().int().nonnegative(), topic: z.enum(TOPICS), confidence: z.enum(['high', 'uncertain']), category: z.enum(['confirmed', 'fees']) }).strict()).max(80),
  answers: z.array(z.object({ questionId: z.number().int().nonnegative(), sentenceIds: z.array(z.number().int().nonnegative()).max(80) }).strict()).max(80),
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
export type ReplyDetail = { sentenceId: number; topic: typeof TOPICS[number]; category: 'confirmed' | 'fees'; confidence: 'high' | 'uncertain'; evidence: string; claim?: string | undefined; sourceLabel?: string | undefined };
export type ReplyAnalysis = { version: 2; method?: 'live' | 'fallback' | undefined; fallbackReason?: string | undefined; details: ReplyDetail[]; unanswered: string[]; questions: string[]; sourceBody: string; correction: string; generatedAt: string };

// Quoted history is not a new statement by the reply author.
export function replySentences(body: string): string[] {
  const normalized = body.replace(/\r\n?/g, '\n');
  const authored = normalized.split(/\n\s*(?:On [\s\S]{1,500}?wrote:|From:|[- ]*(?:Original Message|Forwarded message)[- ]*)/i)[0] ?? '';
  const unsigned = authored.split(/\n\s*(?:--\s*\n|(?:Best|Best regards|Kind regards|Regards|Sincerely|Thanks|Thank you)[,!]?\s*\n|Sent from my\b)/i)[0] ?? '';
  // Email clients soft-wrap prose. A physical line is not a complete sentence.
  return unsigned.split(/\n\s*\n/).flatMap(paragraph => {
    const lines = paragraph.split('\n').filter(line => !/^\s*>/.test(line));
    return lines.join('\n').split(/\n(?=\s*[•*\-]\s+)/).flatMap(block => block.replace(/\s+/g, ' ').trim().split(/(?<=[.!?])\s+(?=[A-Z“"])/));
  }).map(s => s.trim()).filter(Boolean);
}
export function sentQuestions(body: string): string[] {
  const lines = body.replace(/\r\n?/g, '\n').split('\n');
  const bullets = lines.filter(line => /^\s*[•*\-]\s+/.test(line)).map(line => line.replace(/^\s*[•*\-]\s+/, '').trim());
  const prose = lines.filter(line => !/^\s*[•*\-]\s+/.test(line)).join(' ');
  const questions = (prose.match(/[^.!?]*\?/g) ?? []).map(q => q.trim());
  return [...new Set([...questions, ...bullets].filter(Boolean))].slice(0, 80);
}
export function replySourceLabel(body: string): string {
  return /\b(?:demo(?:\s+only)?|test scenario|controlled (?:test|reply)|sample (?:recurring )?costs)\b/i.test(replySentences(body).join(' '))
    ? 'Demo-provided — not independently verified' : 'Property-provided — not independently verified';
}
function uncertainStatement(evidence: string): boolean {
  return /\b(?:cannot|can['’]t|not)\s+(?:be\s+)?(?:guarantee[ds]?|verif(?:y|ied))\b|\b(?:may|might|could)\s+(?:vary|change)\b|\b(?:noise|safety)\b.*\b(?:vary|change|unverified|not guaranteed)\b/i.test(evidence);
}
export function groundExtraction(raw: unknown, sourceBody: string, questions: string[], generatedAt: string): ReplyAnalysis {
  const extraction = extractionSchema.parse(raw);
  const sentences = replySentences(sourceBody);
  const seen = new Set<string>();
  const details = extraction.details.flatMap(detail => {
    const evidence = sentences[detail.sentenceId];
    const key = `${detail.sentenceId}:${detail.category}:${detail.topic}`;
    if (!evidence || seen.has(key)) return [];
    seen.add(key);
    return [{ ...detail, confidence: uncertainStatement(evidence) ? 'uncertain' as const : detail.confidence, evidence }];
  });
  // Without any confident evidence, nothing may be marked answered.
  const confident = new Set(details.filter(d => d.confidence === 'high' && !details.some(other => other.sentenceId === d.sentenceId && other.confidence === 'uncertain')).map(d => d.sentenceId));
  const answered = new Set(extraction.answers.filter(a => questions[a.questionId] && a.sentenceIds.length > 0 && a.sentenceIds.every(id => confident.has(id))).map(a => a.questionId));
  return { version: 2, details, unanswered: questions.filter((_, i) => !answered.has(i)), questions, sourceBody, correction: '', generatedAt };
}
export const savedAnalysisSchema = z.object({
  version: z.literal(2),
  method: z.enum(['live', 'fallback']).optional(), fallbackReason: z.string().optional(),
  details: z.array(z.object({ sentenceId: z.number().int().nonnegative(), topic: z.enum(TOPICS), category: z.enum(['confirmed', 'fees']), confidence: z.enum(['high', 'uncertain']), evidence: z.string(), claim: z.string().optional(), sourceLabel: z.string().optional() }).strict()).max(80),
  unanswered: z.array(z.string()).max(80), questions: z.array(z.string()).max(80), sourceBody: z.string().max(50000), correction: z.string().max(4000), generatedAt: z.string(),
}).strict();
export function validateSavedAnalysis(value: unknown, body: string): ReplyAnalysis {
  const parsed = savedAnalysisSchema.parse(value); const sentences = replySentences(body);
  if (parsed.sourceBody !== body || parsed.details.some(d => sentences[d.sentenceId] !== d.evidence.replace(/\s+/g, ' ').trim() || (parsed.method && (!body.includes(d.evidence) || !d.claim || !d.evidence.includes(d.claim) || d.sourceLabel !== replySourceLabel(body)))) || parsed.unanswered.some(q => !parsed.questions.includes(q))) throw new Error('Summary evidence does not match this reply.');
  return parsed;
}
export function confirmedLocalSummary(value: unknown, body: string, confirmed: boolean): ReplyAnalysis {
  if (!confirmed) throw new Error('Confirm before saving extracted information.');
  return validateSavedAnalysis(value, body);
}
export function recommendedReplyStep(analysis: ReplyAnalysis): string {
  if (analysis.details.some(d => /\btour\b/i.test(d.evidence))) return `Review the proposed tour details.${analysis.details.some(d => d.topic === 'Noise' && d.confidence === 'uncertain') || analysis.unanswered.some(q => /noise/i.test(q)) ? ' Add nighttime noise to the tour checklist.' : ''} Confirm before adding the tour to Google Calendar.`;
  if (analysis.unanswered.length) return 'Ask the leasing office to answer the unanswered questions in writing before making a decision.';
  if (analysis.details.some(d => d.confidence === 'uncertain')) return 'Ask the leasing office to clarify the unverified statements in writing.';
  return 'Review the quoted statements and request written clarification of any fees or conditions before making a decision.';
}