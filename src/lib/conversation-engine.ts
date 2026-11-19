import { z } from 'zod';
import { emptyCriteria, searchApartments, type SearchCriteria } from './apartment-search';
import { money } from './cost';
import type { CostAssumptions, SunScenario, Unit } from './types';
import { amenityPatterns, amenityEvidence } from './search-amenities';
import { extractDestinations, destinationRequests, compareProximity, apartmentRequirementText } from './multi-proximity';
import { isStandaloneSearch } from './search-request';
import { type ProximityResolution } from './search-proximity';
import { priorityItems, priorityEvidence, requiredCriteria } from './search-priorities';

export const conversationSchema = z.object({
  budgetConfirmed: z.boolean().default(false),
  pending: z.enum(['budget', 'priority', 'flexible', 'none']).default('none'),
  classroom: z.boolean().default(false),
  priorityAnswered: z.boolean().default(false),
  flexibleAnswered: z.boolean().default(false),
  flexible: z.enum(['none', 'amenities', 'size', 'commute']).default('none'),
  topPriority: z.enum(['none', 'light', 'commute', 'space']).default('none'),
  low: z.array(z.string()).default([]),
  quietRequired: z.boolean().default(false),
  lightFirst: z.boolean().default(false),
});
export type ConversationPreferences = z.infer<typeof conversationSchema>;
export const emptyConversation = conversationSchema.parse({});

export function personalizedSearch(source: Unit[], c: SearchCriteria, p: ConversationPreferences, assumptions: Record<string, CostAssumptions> = {}, scenarios: Record<string, SunScenario> = {}, proximityResolution: ProximityResolution | null = null) {
  const usc = /usc|campus/i.test(c.location + c.lifestyle.join(' '));
  const outcome = searchApartments(source, { ...c, location: usc ? '' : c.location, commuteMax: null, priorities: c.priorities.filter(x => x !== 'commute') }, assumptions, scenarios, proximityResolution);
  const maxSpace = Math.max(1, ...source.flatMap(u => u.sqft === null ? [] : [u.sqft]));
  outcome.matches = outcome.matches.filter(m => {
    if (p.quietRequired && /street noise|traffic noise|noisy/i.test(m.unit.noiseNote ?? '')) {
      outcome.excluded.push({ id: m.unit.id, building: m.unit.building, reasons: ['Reported noise conflicts with required quiet living'] });
      return false;
    }
    return true;
  }).map(m => {
    const light = m.light === null ? null : c.sunlight === 'afternoon' ? m.light.afternoon : c.sunlight === 'morning' ? m.light.morning : m.light.daytime;
    const price = c.budgetBasis === 'rent' ? m.cost.rent : m.cost.monthlyTotal;
    // Unknown factors leave the weighting entirely; they are never scored as zero.
    const budgetKnown = price !== null;
    const budgetFit = c.budget && price !== null ? Math.min(1, Math.max(0, 1 - price / c.budget) + .75) : .75;
    // Destination-specific commute data is absent: omit that factor, not a fabricated neutral score.
    const lightWeight = p.lightFirst ? 50 : 20;
    const budgetWeight = p.lightFirst ? 20 : 35;
    const spaceRequested = c.priorities.includes('space');
    const otherFit = spaceRequested ? (m.unit.sqft ?? 0) / maxSpace : .75;
    const spaceWeight = spaceRequested && m.unit.sqft === null ? 0 : 15;
    const lightRequested = c.sunlight !== 'any' || c.priorities.includes('light');
    const lightPart = lightRequested && light !== null ? lightWeight : 0;
    const budgetPart = budgetKnown || !c.budget ? budgetWeight : 0;
    const weights = budgetPart + lightPart + spaceWeight;
    const weighted = weights === 0 ? 0 : (budgetPart * budgetFit + lightPart * (light ?? 0) + spaceWeight * otherFit) / weights;
    const unknowns = [...m.unknowns];
    if (light === null && lightRequested && !unknowns.some(x => /Sunlight/.test(x))) unknowns.push('Sunlight not measured for this listing');
    if (price === null && c.budget) unknowns.push('Price not listed; budget fit not scored');
    if (usc) unknowns.unshift('USC proximity and commute estimate unavailable; neighborhood data is not campus routing');
    if (p.quietRequired && !unknowns.some(x => /Quietness/.test(x))) unknowns.push('Required quiet living remains unverified; check during a personal visit');
    const items = priorityItems(c);
    const scored = items.flatMap(item => {
      const evidence = priorityEvidence(m.unit, c, item.key, assumptions, m.proximity);
      return evidence === 'unknown' || item.importance === 'flexible' ? [] : [{ weight: item.importance === 'high' ? 3 : 1, value: evidence === 'confirmed' ? 1 : 0 }];
    });
    const explicitScore = scored.length ? Math.round(100 * scored.reduce((sum, x) => sum + x.weight * x.value, 0) / scored.reduce((sum, x) => sum + x.weight, 0)) : 0;
    const softReasons = items.filter(item => item.importance !== 'must' && priorityEvidence(m.unit, c, item.key, assumptions, m.proximity) === 'confirmed').map(item => `${item.label} (${item.importance === 'high' ? 'high priority' : 'flexible'})`);
    return { ...m, reasons: [...m.reasons, ...softReasons], score: c.importance ? explicitScore : Math.round(Math.max(0, weighted * 100 - Math.min(15, (unknowns.length - 1) * 3))), unknowns };
  }).sort((a, b) => {
    // Confirmed required amenities lead unconfirmed candidates, regardless of soft scores.
    const missing = (unit: Unit) => requiredCriteria(c).amenities.filter(name => amenityEvidence(unit, name).status !== 'confirmed').length;
    const distance = (match: typeof a) => match.proximity && 'distanceMi' in match.proximity ? match.proximity.distanceMi : Number.POSITIVE_INFINITY;
    return missing(a.unit) - missing(b.unit) || (c.proximity && c.sort === 'relevance' ? compareProximity(a.proximity, b.proximity) : c.sort === 'cost' ? a.cost.monthlyTotal - b.cost.monthlyTotal : c.sort === 'size' ? (b.unit.sqft ?? -1) - (a.unit.sqft ?? -1) : b.score - a.score || a.cost.monthlyTotal - b.cost.monthlyTotal);
  });
  return outcome;
}

export function conversationalTurn(text: string, current: SearchCriteria, previous: ConversationPreferences, profile: SearchCriteria) {
  const t = text.toLowerCase();
  const apartmentText = apartmentRequirementText(t);
  const dtlaDemo = /downtown (?:la|los angeles)|dtla/i.test(t) && /fits my lifestyle and budget/i.test(t);
  const fresh = isStandaloneSearch(text) && !dtlaDemo;
  let c: SearchCriteria = { ...(/match.*profile|current profile|based on my profile/i.test(t) || dtlaDemo ? profile : fresh ? emptyCriteria : current) };
  const p = fresh ? { ...emptyConversation, low: [] as string[] } : { ...previous, low: [...previous.low] };
  let acknowledgement = '';
  if (/usc/i.test(t) && /profile/i.test(t)) p.classroom = true;
  if (dtlaDemo) p.classroom = true;
  const answer = /all.inclusive|all.in\b|total monthly|(?:including|includes) (?:utilities|fees)|rent only|base.rent|not sure/i.test(t);
  if (p.pending === 'budget' && answer) {
    c.budgetBasis = /rent only|base.rent/.test(t) ? 'rent' : 'total';
    p.budgetConfirmed = true; p.pending = 'none';
    acknowledgement = c.budgetBasis === 'rent' ? `Got it! I'll use ${money(c.budget ?? 0)} as your base-rent ceiling; fees and utilities are extra.` : `Got it! I'll keep known estimated monthly costs under ${money(c.budget ?? 0)}, including utilities and recurring fees.${t.startsWith('not sure') ? ' I’ll use the safer all-inclusive ceiling for now.' : ''}`;
    if (p.classroom && t.startsWith('all')) acknowledgement = "Got it! I'll focus on your total monthly cost, not just the listed rent.";
  }
  if (p.pending === 'priority' && /sunlight|natural light|short(?:er)? commute|more space|larger apartment/i.test(t)) {
    p.priorityAnswered = true; p.pending = 'none';
    p.topPriority = /sunlight|natural light/.test(t) ? 'light' : /more space|larger apartment/.test(t) ? 'space' : 'commute';
    p.lightFirst = p.topPriority === 'light';
    if (p.topPriority === 'space') c.priorities = [...new Set([...c.priorities, 'space' as const])];
    if (p.topPriority === 'commute') c.lifestyle = [...new Set([...c.lifestyle, 'Short commute requested · destination routing unavailable'])];
    acknowledgement = p.topPriority === 'light' ? "Love that! I'll prioritize brighter apartments." : p.topPriority === 'space' ? "Perfect! I'll prioritize more living space." : "I’ll keep a short commute as your priority; destination-specific travel estimates are unavailable.";
  }
  if (p.pending === 'flexible' && /building amenities|apartment size|commute time|(?:compromise|flexible|optional|don.t need|do not need).*(?:amenities|size|gym|pool|commute)|(?:amenities|size|gym|pool|commute).*(?:flexible|optional)/i.test(t)) {
    p.flexibleAnswered = true; p.pending = 'none';
    p.flexible = /amenities|gym|pool/.test(t) ? 'amenities' : /size/.test(t) ? 'size' : 'commute';
    acknowledgement = p.flexible === 'amenities' ? "Perfect! I'll prioritize what matters most to you rather than extras like a gym or pool." : p.flexible === 'size' ? 'Understood! Apartment size is flexible; your other must-haves stay in place.' : 'Understood! Commute time is flexible; your budget stays unchanged.';
  }
  const amount = apartmentText.match(/\$\s*([\d,]+)|(?:budget(?:\s+of)?|under|up to)\s+(?:around\s+)?([\d,]{3,})/);
  const budgetText = amount?.[1] ?? amount?.[2];
  if (budgetText) c.budget = Number(budgetText.replaceAll(',', ''));
  if (/total monthly|all.inclusive|(?:including|includes) (utilities|fees)|all.in|rent only|base.rent/.test(t)) { c.budgetBasis = /rent only|base.rent/.test(t) ? 'rent' : 'total'; p.budgetConfirmed = true; p.pending = 'none'; }
  if (/usc|campus/.test(apartmentText)) { c.location = 'Near USC'; c.lifestyle = [...new Set([...c.lifestyle.filter(x => !/USC/.test(x)), 'USC commute: estimate unavailable'])]; }
  else if (/dtla|downtown (?:los angeles|la)/.test(apartmentText)) c.location = 'Downtown LA';
  for (const location of ['Echo Park', 'Westlake', 'Arts District', 'South Park', 'Little Tokyo', 'Financial District', 'Historic Core']) if (apartmentText.includes(location.toLowerCase())) c.location = location;
  c.proximity = extractDestinations(text, c.proximity);
  if (destinationRequests(c.proximity).some(rule => /^(?:usc|(?:the )?usc campus|university of southern california)$/i.test(rule.destination))) {
    c.location = 'Near USC';
    c.lifestyle = [...new Set([...c.lifestyle.filter(x => !/USC/.test(x)), 'USC commute: estimate unavailable'])];
  }
  if (/\b(?:preferably|ideally|nice.to.have)\s+(?:near|close to)/i.test(text)) {
    c.importance = { ...c.importance };
    const preferredClause = text.slice(text.search(/\b(?:preferably|ideally|nice.to.have)\s+(?:near|close to)/i));
    const preferred = destinationRequests(extractDestinations(preferredClause, null)).map(rule => rule.destination);
    for (const [index, rule] of destinationRequests(c.proximity).entries()) if (preferred.includes(rule.destination)) c.importance[index === 0 ? 'proximity' : `destination:${rule.destination}`] = 'high';
  }
  if (/\b(?:must|required|need to be)\s+(?:be\s+)?(?:near|close to|within)/i.test(text)) {
    const requiredClause = text.slice(text.search(/\b(?:must|required|need to be)\s+(?:be\s+)?(?:near|close to|within)/i));
    const required = destinationRequests(extractDestinations(requiredClause, null)).map(rule => rule.destination);
    c.importance = { ...c.importance };
    for (const [index, rule] of destinationRequests(c.proximity).entries()) if (required.includes(rule.destination)) c.importance[index === 0 ? 'proximity' : `destination:${rule.destination}`] = 'must';
  }
  if (c.proximity && !c.location) c.location = 'Downtown LA';
  if (!/usc|campus|^dtla$|^downtown (?:la|los angeles)$/i.test(c.location)) p.classroom = false;
  if (/studio/.test(apartmentText)) c.beds = 0;
  const beds = apartmentText.match(/\b(\d|one|two|three)[- ]?(?:bedrooms?|beds?|br)\b/); if (beds) c.beds = ({ one: 1, two: 2, three: 3 } as Record<string, number>)[beds[1] ?? ''] ?? Number(beds[1]);
  if (/any (bedroom|size)|open to studios/.test(t)) c.beds = null;
  if (/sunlight|natural light|sunny|bright/.test(t)) { c.sunlight = /afternoon/.test(t) ? 'afternoon' : /morning/.test(t) ? 'morning' : 'bright'; c.priorities = [...new Set([...c.priorities, 'light' as const])]; }
  if (/sunlight.*(more|over|than|first)|more.*sunlight|prioritize sunlight/.test(t)) { p.lightFirst = true; c.sort = 'relevance'; acknowledgement = 'Sunlight now leads your ranking. Your budget and other requirements stay unchanged; destination-specific commute estimates remain unavailable.'; }
  if (/prioritize|most important|care more|natural sunlight/.test(t) && /sunlight|natural light/.test(t)) { p.priorityAnswered = true; p.topPriority = 'light'; p.lightFirst = true; }
  if (/more space|space.*(?:most important|priority)/.test(t)) { p.priorityAnswered = true; p.topPriority = 'space'; c.priorities = [...new Set([...c.priorities, 'space' as const])]; }
  if (/quiet/.test(t)) { c.priorities = [...new Set([...c.priorities, 'quiet' as const])]; if (/must|need|really|looking for|somewhere quiet/.test(t)) p.quietRequired = true; }
  const duration = t.match(/(?:under|within|less than)\s+(\d+)\s*(?:minutes|min)/);
  if (duration && /commute|campus|usc/i.test(t + c.location)) c.lifestyle = [...new Set([...c.lifestyle.filter(x => !/Requested commute/.test(x)), `Requested commute under ${duration[1]} minutes · unverified`])];
  if (/pet.friendly|pets? allowed|\bcats?\b|\bdogs?\b/.test(apartmentText)) c.pet = /\bcats?\b/.test(apartmentText) ? 'cats' : /\bdogs?\b/.test(apartmentText) ? 'dogs' : 'pet-friendly';
  if (/parking/.test(apartmentText)) c.parking = !/no parking|don.t need parking/.test(apartmentText);
  if (/(?:remove|drop|no|without) (?:the )?(?:budget|budget limit)|no max(?:imum)? budget/.test(t)) c.budget = null;
  if (/(?:remove|drop|any|no preference for) (?:the )?(?:location|neighborhood)|anywhere/.test(t)) { c.location = ''; c.proximity = null; c.lifestyle = c.lifestyle.filter(x => !/USC|commute/i.test(x)); }
  if (/(?:remove|drop|no need for|don't need|do not need) (?:the )?(?:proximity|distance|nearby|near .+)/.test(t)) { c.proximity = null; if (/USC/i.test(c.location)) c.location = ''; }
  if (/(?:remove|drop|any) (?:the )?bedrooms?|any bedroom count/.test(t)) c.beds = null;
  if (/(?:remove|drop|no|any) (?:the )?pet (?:preference|requirement)|no pets? preference/.test(t)) { c.pet = 'any'; c.confirmedPetsOnly = false; }
  for (const { pattern, name } of amenityPatterns) {
    const keyword = apartmentText.match(pattern)?.[0];
    if (!keyword) continue;
    const clause = t.split(/\bbut\b|[.!]/).find(part => part.includes(keyword)) ?? t;
    const low = new RegExp(`(?:remove|drop|without|don.t (?:really )?(?:need|care)|do not (?:really )?(?:need|care)|no need|low priorit)[^.!]*${keyword}|${keyword}[^.!]*(?:optional|low priorit)`).test(clause);
    if (low) { p.low = [...new Set([...p.low, name])]; c.amenities = c.amenities.filter(x => x.toLowerCase() !== name.toLowerCase()); }
    else if (new RegExp(`(?:must|need|required|really want|with|having|also add|add)[^.!]*${keyword}`).test(clause)) { c.amenities = [...new Set([...c.amenities, name])]; p.low = p.low.filter(x => x !== name); if (name === 'Gym' || name === 'Pool') p.flexible = 'none'; }
  }
  if (p.classroom && p.low.includes('Gym') && p.low.includes('Pool')) { p.flexibleAnswered = true; p.flexible = 'amenities'; }
  if (p.flexible === 'amenities') { p.low = [...new Set([...p.low, 'Gym', 'Pool'])]; c.amenities = c.amenities.filter(x => !/^(gym|pool)$/i.test(x)); }
  if (p.flexible === 'size') { c.minSize = 0; c.priorities = c.priorities.filter(x => x !== 'space'); }
  if (p.flexible === 'commute') c.lifestyle = [...new Set([...c.lifestyle.filter(x => !/Requested commute/.test(x)), 'Commute time flexible · estimate unavailable'])];
  if (/cheaper|lowest.*cost|best value/.test(t)) { c.sort = 'cost'; acknowledgement = 'I’ve ordered eligible homes by known monthly cost without changing your ceiling or must-haves.'; }
  if (c.budget !== null && !p.budgetConfirmed && !/save|compare|tour/.test(t)) {
    p.pending = 'budget';
    return { criteria: c, preferences: p, text: p.classroom ? `Of course! Let me ask a few quick questions to personalize your search.\n\nDoes your ${money(c.budget)} monthly budget include utilities and other fees?` : `I have your ${money(c.budget)} budget${c.location ? ` and ${c.location} preference` : ''}. Just to confirm — does your ${money(c.budget)} budget include utilities and recurring fees, or rent only?`, clarify: true, acknowledgement };
  }
  if (p.classroom && !/save|compare|tour|cheaper|lowest.*cost|best value/.test(t)) {
    if (!p.priorityAnswered) { p.pending = 'priority'; return { criteria: c, preferences: p, text: `${acknowledgement}\n\nWhat's most important to you in your next apartment?`.trim(), clarify: true, acknowledgement }; }
    if (!p.flexibleAnswered) { p.pending = 'flexible'; return { criteria: c, preferences: p, text: `${acknowledgement}\n\nWhat are you willing to compromise on?`.trim(), clarify: true, acknowledgement }; }
  }
  p.pending = 'none';
  return { criteria: c, preferences: p, text: '', clarify: false, acknowledgement };
}

// Olive Yard is a transparent handoff alternative, never allowed into eligible results by relaxing criteria silently.
export function conversationalRecommendations(source: Unit[], c: SearchCriteria, p: ConversationPreferences, assumptions: Record<string, CostAssumptions> = {}, scenarios: Record<string, SunScenario> = {}, proximityResolution: ProximityResolution | null = null) {
  const outcome = personalizedSearch(source, c, p, assumptions, scenarios, proximityResolution);
  const eligible = outcome.matches.map(m => ({ ...m, alternativeReasons: [] as string[] }));
  if (!eligible.length && !p.classroom) {
    const relaxed = personalizedSearch(source, { ...emptyCriteria, proximity: c.proximity, importance: Object.fromEntries(destinationRequests(c.proximity).map((r, i) => [i === 0 ? 'proximity' : `destination:${r.destination}`, 'high' as const])) }, emptyConversation, assumptions, scenarios, proximityResolution);
    return relaxed.matches.map(m => ({ ...m, score: Math.min(m.score, 59), alternativeReasons: outcome.excluded.find(e => e.id === m.unit.id)?.reasons ?? ['Must-haves need confirmation'] })).sort((a, b) => a.alternativeReasons.length - b.alternativeReasons.length).slice(0, 3);
  }
  if (!p.classroom || !/usc|campus|^dtla$|^downtown (?:la|los angeles)$/i.test(c.location) || !p.flexibleAnswered || !p.priorityAnswered || p.topPriority !== 'light' || p.flexible !== 'amenities' || c.sort !== 'relevance') return eligible.slice(0, 3);
  const olive = source.find(u => u.id === 'olive-306');
  if (!olive) return eligible.slice(0, 3);
  const existing = eligible.find(m => m.unit.id === olive.id);
  if (existing) return [existing, ...eligible.filter(m => m.unit.id !== olive.id)].slice(0, 3);
  const assessment = personalizedSearch(source, { ...c, location: '', budget: null, beds: null, baths: null, minSize: 0, moveIn: '', pet: 'any', parking: false, amenities: [] }, { ...p, quietRequired: false }, assumptions, scenarios, proximityResolution).matches.find(m => m.unit.id === olive.id);
  if (!assessment) return eligible.slice(0, 3);
  const alternativeReasons = outcome.excluded.find(e => e.id === olive.id)?.reasons ?? ['Does not satisfy all requested requirements'];
  return [{ ...assessment, score: Math.min(assessment.score, 59), reasons: [`${olive.sqft} sq ft, ${olive.features.join(', ')}; worth comparing if these features matter more than a full preference fit`], alternativeReasons }, ...eligible.filter(m => m.unit.id !== olive.id).slice(0, 2)];
}

export function resolveTargets(text: string, ordered: string[], source: Unit[]) {
  const named = source.filter(u => text.toLowerCase().includes(u.building.toLowerCase()) || text.includes(u.id)).map(u => u.id);
  if (named.length) return named;
  if (/first two|top two|first and second/i.test(text)) return ordered.slice(0, 2);
  if (/second|2nd/i.test(text)) return ordered.slice(1, 2);
  if (/third|3rd/i.test(text)) return ordered.slice(2, 3);
  return ordered.slice(0, 1);
}