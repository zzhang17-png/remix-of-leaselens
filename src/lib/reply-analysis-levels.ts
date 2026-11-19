import { z } from 'zod';
import { TOPICS, groundExtraction, replySentences, replySourceLabel, type ReplyAnalysis } from './gmail-analysis';

export const liveReplySchema = z.object({
  details: z.array(z.object({ sentenceId: z.number().int().nonnegative(), topic: z.enum(TOPICS), category: z.enum(['confirmed', 'fees']), claim: z.string().min(1), evidence: z.string().min(1), sourceLabel: z.string(), confidence: z.enum(['high', 'uncertain']) }).strict()).max(80),
  answers: z.array(z.object({ questionId: z.number().int().nonnegative(), sentenceIds: z.array(z.number().int().nonnegative()).max(80) }).strict()).max(80),
}).strict();
export const liveReplyJsonSchema = {
  type: 'object', additionalProperties: false, required: ['details', 'answers'], properties: {
    details: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['sentenceId', 'topic', 'category', 'claim', 'evidence', 'sourceLabel', 'confidence'], properties: {
      sentenceId: { type: 'integer' }, topic: { type: 'string', enum: [...TOPICS] }, category: { type: 'string', enum: ['confirmed', 'fees'] }, claim: { type: 'string' }, evidence: { type: 'string' }, sourceLabel: { type: 'string' }, confidence: { type: 'string', enum: ['high', 'uncertain'] },
    } } },
    answers: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['questionId', 'sentenceIds'], properties: { questionId: { type: 'integer' }, sentenceIds: { type: 'array', items: { type: 'integer' } } } } },
  },
};

export function fallbackReply(body: string, questions: string[], generatedAt: string, reason: string): ReplyAnalysis {
  const sentences = exactReplySentences(body);
  const rows = sentences.flatMap((evidence, sentenceId) => {
    const text = evidence.replace(/\s+/g, ' ');
    const details: { sentenceId: number; topic: typeof TOPICS[number]; category: 'confirmed' | 'fees'; confidence: 'high' | 'uncertain' }[] = [];
    const add = (topic: typeof TOPICS[number], category: 'confirmed' | 'fees', confidence: 'high' | 'uncertain' = 'high') => details.push({ sentenceId, topic, category, confidence });
    if (/pets? (?:are )?(?:allowed|permitted|not allowed|prohibited)/i.test(text)) add('Pets', 'confirmed');
    if (/\$\s*\d/.test(text)) add('Fees', 'fees');
    if (/utilities.*separate|separate.*utilities/i.test(text)) { add('Conditions', 'confirmed'); add('Conditions', 'fees'); }
    if (/tour|appointment|visit/i.test(text) && /\d{4}|\d{1,2}:\d{2}|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday/i.test(text)) add('Availability', 'confirmed');
    if (/cannot guarantee|can['’]t guarantee|not guaranteed|not verified|cannot be verified/i.test(text)) add(/noise/i.test(text) ? 'Noise' : 'Other', 'confirmed', 'uncertain');
    if (/recommend.*visit.*evening/i.test(text)) add('Noise', 'confirmed', 'uncertain');
    return details;
  });
  const grounded = groundExtraction({ details: rows, answers: [] }, body, questions, generatedAt);
  return { ...grounded, method: 'fallback', fallbackReason: reason, details: grounded.details.map(d => ({ ...d, evidence: sentences[d.sentenceId] ?? d.evidence, claim: sentences[d.sentenceId] ?? d.evidence, sourceLabel: replySourceLabel(body) })) };
}

export function exactReplySentences(body: string): string[] {
  let offset = 0;
  return replySentences(body).flatMap(sentence => {
    const pattern = sentence.split(/\s+/).map(word => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\s+');
    const match = new RegExp(pattern).exec(body.slice(offset));
    if (!match) return [];
    offset += match.index + match[0].length;
    return [match[0]];
  });
}
export function groundLiveReply(raw: unknown, body: string, questions: string[], generatedAt: string): ReplyAnalysis {
  const output = liveReplySchema.parse(raw);
  const sentences = exactReplySentences(body);
  // Provenance is owned by the app, not model punctuation; evidence remains byte-exact.
  const accepted = output.details.filter(d => sentences[d.sentenceId] === d.evidence && body.includes(d.evidence) && d.evidence.includes(d.claim));
  if (!accepted.length) throw new Error('No exact reply-backed claims survived validation.');
  const grounded = groundExtraction({ details: accepted.map(({ claim, evidence, sourceLabel, ...d }) => d), answers: output.answers }, body, questions, generatedAt);
  return { ...grounded, method: 'live', details: grounded.details.map(d => {
    const row = accepted.find(a => a.sentenceId === d.sentenceId && a.category === d.category && a.topic === d.topic);
    return { ...d, evidence: sentences[d.sentenceId] ?? d.evidence, claim: row?.claim ?? d.evidence, sourceLabel: replySourceLabel(body) };
  }) };
}