import { z } from 'zod';
import { emptyCriteria, searchApartments, type SearchCriteria } from './apartment-search';
import { money } from './cost';
import type { CostAssumptions, SunScenario, Unit } from './types';

export const conversationSchema = z.object({
  budgetConfirmed: z.boolean().default(false),
  pending: z.enum(['budget', 'none']).default('none'),
  low: z.array(z.string()).default([]),
  quietRequired: z.boolean().default(false),
  lightFirst: z.boolean().default(false),
});
export type ConversationPreferences = z.infer<typeof conversationSchema>;
export const emptyConversation = conversationSchema.parse({});

export function personalizedSearch(source: Unit[], c: SearchCriteria, p: ConversationPreferences, assumptions: Record<string, CostAssumptions> = {}, scenarios: Record<string, SunScenario> = {}) {
  const usc = /usc|campus/i.test(c.location + c.lifestyle.join(' '));
  const outcome = searchApartments(source, { ...c, location: usc ? '' : c.location, commuteMax: null, priorities: c.priorities.filter(x => x !== 'commute') }, assumptions, scenarios);
  const maxSpace = Math.max(1, ...source.map(u => u.sqft));
  outcome.matches = outcome.matches.filter(m => {
    if (p.quietRequired && /street noise|traffic noise|noisy/i.test(m.unit.noiseNote ?? '')) {
      outcome.excluded.push({ id: m.unit.id, building: m.unit.building, reasons: ['Reported noise conflicts with required quiet living'] });
      return false;
    }
    return true;
  }).map(m => {
    const light = c.sunlight === 'afternoon' ? m.light.afternoon : c.sunlight === 'morning' ? m.light.morning : m.light.daytime;
    const price = c.budgetBasis === 'rent' ? m.cost.rent : m.cost.monthlyTotal;
    const budgetFit = c.budget ? Math.min(1, Math.max(0, 1 - price / c.budget) + .75) : .75;
    // Destination-specific commute data is absent: omit that factor, not a fabricated neutral score.
    const lightWeight = p.lightFirst ? 50 : 20;
    const budgetWeight = p.lightFirst ? 20 : 35;
    const otherFit = c.priorities.includes('space') ? m.unit.sqft / maxSpace : .75;
    const weights = budgetWeight + (c.sunlight !== 'any' || c.priorities.includes('light') ? lightWeight : 0) + 15;
    const weighted = (budgetWeight * budgetFit + (weights > budgetWeight + 15 ? lightWeight * light : 0) + 15 * otherFit) / weights;
    const unknowns = [...m.unknowns];
    if (usc) unknowns.unshift('USC proximity and commute estimate unavailable; neighborhood data is not campus routing');
    if (p.quietRequired && !unknowns.some(x => /Quietness/.test(x))) unknowns.push('Required quiet living remains unverified; check during a personal visit');
    return { ...m, score: Math.round(Math.max(0, weighted * 100 - Math.min(15, (unknowns.length - 1) * 3))), unknowns };
  }).sort((a, b) => c.sort === 'cost' ? a.cost.monthlyTotal - b.cost.monthlyTotal : c.sort === 'size' ? b.unit.sqft - a.unit.sqft : b.score - a.score || a.cost.monthlyTotal - b.cost.monthlyTotal);
  return outcome;
}

export function conversationalTurn(text: string, current: SearchCriteria, previous: ConversationPreferences, profile: SearchCriteria) {
  const t = text.toLowerCase();
  let c: SearchCriteria = { ...(/match.*profile|current profile/i.test(t) ? profile : current) };
  const p = { ...previous, low: [...previous.low] };
  let acknowledgement = '';
  const answer = /^(all-inclusive|rent only|not sure yet)[.!]?$/i.test(text.trim());
  if (p.pending === 'budget' && answer) {
    c.budgetBasis = t.startsWith('rent') ? 'rent' : 'total';
    p.budgetConfirmed = true; p.pending = 'none';
    acknowledgement = t.startsWith('rent') ? `Got it! I'll use ${money(c.budget ?? 0)} as your base-rent ceiling; fees and utilities are extra.` : `Got it! I'll keep known estimated monthly costs under ${money(c.budget ?? 0)}, including utilities and recurring fees.${t.startsWith('not sure') ? ' I’ll use the safer all-inclusive ceiling for now.' : ''}`;
  }
  const amount = t.match(/\$\s*([\d,]+)|(?:budget(?:\s+of)?|under|up to)\s+(?:around\s+)?([\d,]{3,})/);
  const budgetText = amount?.[1] ?? amount?.[2];
  if (budgetText) c.budget = Number(budgetText.replaceAll(',', ''));
  if (/total monthly|all.inclusive|including (utilities|fees)|all.in|rent only|base.rent/.test(t)) { c.budgetBasis = /rent only|base.rent/.test(t) ? 'rent' : 'total'; p.budgetConfirmed = true; p.pending = 'none'; }
  if (/usc|campus/.test(t)) { c.location = 'Near USC'; c.lifestyle = [...new Set([...c.lifestyle.filter(x => !/USC/.test(x)), 'USC commute: estimate unavailable'])]; }
  else if (/dtla|downtown los angeles/.test(t)) c.location = 'DTLA';
  for (const location of ['Echo Park', 'Westlake', 'Arts District', 'South Park', 'Little Tokyo', 'Historic Core']) if (t.includes(location.toLowerCase())) c.location = location;
  if (/studio/.test(t)) c.beds = 0;
  const beds = t.match(/([12])[- ](?:bedroom|bed|br)/); if (beds) c.beds = Number(beds[1]);
  if (/any (bedroom|size)|open to studios/.test(t)) c.beds = null;
  if (/sunlight|natural light|sunny|bright/.test(t)) { c.sunlight = /afternoon/.test(t) ? 'afternoon' : /morning/.test(t) ? 'morning' : 'bright'; c.priorities = [...new Set([...c.priorities, 'light' as const])]; }
  if (/sunlight.*(more|over|than|first)|more.*sunlight|prioritize sunlight/.test(t)) { p.lightFirst = true; c.sort = 'relevance'; acknowledgement = 'Sunlight now leads your ranking. Your budget and other requirements stay unchanged; USC commute estimates remain unavailable.'; }
  if (/quiet/.test(t)) { c.priorities = [...new Set([...c.priorities, 'quiet' as const])]; if (/must|need|really|looking for|somewhere quiet/.test(t)) p.quietRequired = true; }
  const duration = t.match(/(?:under|within|less than)\s+(\d+)\s*(?:minutes|min)/);
  if (duration && /commute|campus|usc/i.test(t + c.location)) c.lifestyle = [...new Set([...c.lifestyle.filter(x => !/Requested commute/.test(x)), `Requested commute under ${duration[1]} minutes · unverified`])];
  if (/pet.friendly|cats|dogs/.test(t)) c.pet = /cats/.test(t) ? 'cats' : /dogs/.test(t) ? 'dogs' : 'pet-friendly';
  if (/parking/.test(t)) c.parking = !/no parking|don.t need parking/.test(t);
  for (const [keyword, name] of [['gym', 'Gym'], ['pool', 'Pool'], ['balcony', 'Balcony'], ['in-unit laundry', 'In-unit laundry']] as const) {
    if (!t.includes(keyword)) continue;
    const clause = t.split(/\bbut\b|[.!]/).find(part => part.includes(keyword)) ?? t;
    const low = new RegExp(`(?:don.t (?:really )?(?:need|care)|no need|low priorit)[^.!]*${keyword}|${keyword}[^.!]*(?:optional|low priorit)`).test(clause);
    if (low) { p.low = [...new Set([...p.low, name])]; c.amenities = c.amenities.filter(x => x.toLowerCase() !== name.toLowerCase()); }
    else if (new RegExp(`(?:must|need|required|really want)[^.!]*${keyword}`).test(clause)) { c.amenities = [...new Set([...c.amenities, name])]; p.low = p.low.filter(x => x !== name); }
  }
  if (/cheaper|lowest.*cost|best value/.test(t)) { c.sort = 'cost'; acknowledgement = 'I’ve ordered eligible homes by known monthly cost without changing your ceiling or must-haves.'; }
  if (c.budget !== null && !p.budgetConfirmed && !/save|compare|tour/.test(t)) {
    p.pending = 'budget';
    return { criteria: c, preferences: p, text: `I have your ${money(c.budget)} budget${c.location ? ` and ${c.location} preference` : ''}. Just to confirm — does your ${money(c.budget)} budget include utilities and recurring fees, or rent only?`, clarify: true, acknowledgement };
  }
  return { criteria: c, preferences: p, text: '', clarify: false, acknowledgement };
}

export function resolveTargets(text: string, ordered: string[], source: Unit[]) {
  const named = source.filter(u => text.toLowerCase().includes(u.building.toLowerCase()) || text.includes(u.id)).map(u => u.id);
  if (named.length) return named;
  if (/first two|top two|first and second/i.test(text)) return ordered.slice(0, 2);
  if (/second|2nd/i.test(text)) return ordered.slice(1, 2);
  if (/third|3rd/i.test(text)) return ordered.slice(2, 3);
  return ordered.slice(0, 1);
}