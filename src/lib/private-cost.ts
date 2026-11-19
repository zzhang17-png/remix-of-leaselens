import { z } from 'zod';
import { computeCost, defaultAssumptions } from './cost';
import { costPresentation } from './cost-verification';
import type { CostProfile } from './types';

export const feeKeys = ['rent', 'requiredFees', 'utilities', 'insurance', 'parking', 'petRent', 'refundableDeposit', 'nonrefundableDeposit'] as const;
export const feeAnswerSchema = z.object({
  amount: z.number().min(0).max(1000000), frequency: z.enum(['monthly', 'one-time']),
  dueAtMoveIn: z.boolean(), refundable: z.boolean().nullable(), quoteDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  conditions: z.string().max(2000), quote: z.string().max(4000),
});
export type FeeAnswer = z.infer<typeof feeAnswerSchema>;
export const costQuestionSchema = z.object({ id: z.string().min(1).max(100), key: z.enum(feeKeys).nullable(), text: z.string().min(1).max(500), answer: feeAnswerSchema.nullable() }).superRefine((q, ctx) => {
  if (!q.answer) return;
  if (!q.key || /depends|screening|subject to|up to|may|estimated/i.test(q.answer.conditions)) ctx.addIssue({ code: 'custom', message: 'Conditional or unsupported fees must remain unresolved.' });
  if (q.key?.includes('Deposit') && (q.answer.frequency !== 'one-time' || q.answer.refundable === null)) ctx.addIssue({ code: 'custom', message: 'Confirm deposit timing and refundability.' });
});
export type CostQuestion = z.infer<typeof costQuestionSchema>;
export const notebookSchema = z.object({ questions: z.array(costQuestionSchema).max(100), notes: z.string().max(20000) }).superRefine((n, ctx) => {
  const keys = n.questions.filter(q => q.answer && q.key).map(q => q.key);
  if (new Set(keys).size !== keys.length) ctx.addIssue({ code: 'custom', message: 'Each fee may have only one confirmed quote.' });
});
export type CostNotebook = z.infer<typeof notebookSchema>;
export const emptyNotebook: CostNotebook = { questions: [], notes: '' };
const labelKeys: Record<string, typeof feeKeys[number]> = { 'Base rent': 'rent', 'Required monthly fees': 'requiredFees', Utilities: 'utilities', Insurance: 'insurance', 'Parking rent': 'parking', 'Pet rent': 'petRent', 'Refundable deposit': 'refundableDeposit', 'Non-refundable deposit': 'nonrefundableDeposit' };
export function missingCostQuestions(profile: CostProfile, parkingOn: boolean, petOn: boolean): CostQuestion[] {
  return costPresentation(profile, { ...defaultAssumptions, parkingOn, petOn }).questions.map(({ label, text }) => ({ id: `cost-${label}`, key: labelKeys[label] ?? null, text, answer: null }));
}
export function mergeCostQuestions(notebook: CostNotebook, incoming: CostQuestion[]): CostNotebook {
  const questions = [...notebook.questions];
  for (const item of incoming) if (!questions.some(q => q.id === item.id || q.text.toLowerCase() === item.text.toLowerCase())) questions.push(item);
  return { ...notebook, questions };
}
export const SAMPLE_TOUR_NOTES = 'The leasing agent said there’s a $35 monthly amenity fee. Parking is $150. The security deposit depends on screening.';
export type FeeSuggestion = { key: typeof feeKeys[number]; text: string; amount: number | null; frequency: 'monthly' | 'one-time' | null; quote: string; conditions: string; warning: string };
export function extractDemoFees(notes: string): FeeSuggestion[] {
  const results: FeeSuggestion[] = [];
  for (const quote of notes.split(/(?<=[.!?])\s+|\n/).filter(Boolean)) {
    const key = /deposit/i.test(quote) ? 'refundableDeposit' : /parking/i.test(quote) ? 'parking' : /pet rent/i.test(quote) ? 'petRent' : /amenity|amenities|required.*fee/i.test(quote) ? 'requiredFees' : /utilit/i.test(quote) ? 'utilities' : /insurance/i.test(quote) ? 'insurance' : null;
    if (!key) continue;
    const amounts = [...quote.matchAll(/\$([\d,]+(?:\.\d{1,2})?)/g)];
    const conditional = /depends|screening|subject to|up to|starting|from\s+\$|may|estimated/i.test(quote);
    const amount = amounts.length === 1 && !conditional ? Number(amounts[0]?.[1]?.replaceAll(',', '')) : null;
    const monthly = /monthly|per month|\/mo\b|each month/i.test(quote);
    const once = /one.time|once|upfront/i.test(quote);
    const frequency = monthly !== once ? monthly ? 'monthly' : 'one-time' : null;
    results.push({ key, text: key === 'requiredFees' ? 'Which required monthly fees apply, and how much are they?' : key === 'parking' ? 'How much does parking cost each month?' : key === 'refundableDeposit' ? 'How much is the security deposit, and is it refundable?' : `What is the ${key} charge?`, amount, frequency, quote, conditions: conditional ? quote : '', warning: conditional ? 'Needs confirmation · conditional amount' : amount === null ? 'Needs confirmation · missing or ambiguous amount' : frequency === null ? 'Is this monthly or one-time?' : '' });
  }
  return results;
}

export function privateCostEstimate(profile: CostProfile, notebook: CostNotebook, parkingOn: boolean, petOn: boolean) {
  const adjusted: CostProfile = { ...profile, deposit: { ...profile.deposit } };
  const confirmed = notebook.questions.filter((q): q is CostQuestion & { key: typeof feeKeys[number]; answer: FeeAnswer } => q.key !== null && q.answer !== null);
  const unique = new Map(confirmed.map(q => [q.key, q]));
  let oneTimeDue = 0;
  let refundableDue = 0;
  let monthlyDueAdjustment = 0;
  for (const [key, { answer }] of unique) {
    if ((key === 'parking' && !parkingOn) || (key === 'petRent' && !petOn)) continue;
    if (key === 'refundableDeposit' || key === 'nonrefundableDeposit') {
      adjusted.deposit[key === 'refundableDeposit' ? 'refundable' : 'nonrefundable'] = 0;
    } else adjusted[key] = answer.frequency === 'monthly' ? answer.amount : 0;
    if (answer.frequency === 'one-time' && answer.dueAtMoveIn) {
      oneTimeDue += answer.amount;
      if (answer.refundable) refundableDue += answer.amount;
    }
    if (answer.frequency === 'monthly' && !answer.dueAtMoveIn) monthlyDueAdjustment -= answer.amount;
  }
  const cost = computeCost(adjusted, { ...defaultAssumptions, parkingOn, petOn });
  const presentation = costPresentation(adjusted, { ...defaultAssumptions, parkingOn, petOn });
  return { ...presentation, cost, moveInKnown: Math.max(0, presentation.moveInKnown + oneTimeDue + monthlyDueAdjustment), refundableDue: cost.moveInRefundable + refundableDue, confirmed: [...unique.values()] };
}