import { computeCost, defaultAssumptions, money } from './cost';
import type { CostAssumptions, Unit } from './types';
import { propertySummary } from './property-summary';
import { computeSun, scenarioFromUnit } from './sun';

const topicPatterns = {
  sunlight: /sunlight|sunny|bright|natural light|daylight|direct light/,
  views: /\bviews?\b|windows?|obstruct/,
  cost: /\brent\b|cost|price|utilities|insurance|fees?|deposit|concession|credits?|expensive|afford|budget|pay|payment|each month|monthly|promotion|offers?|deals?/,
  pets: /pets?|cats?|dogs?|animals?|breed/,
  parking: /parking|garage|waitlist/,
  amenities: /amenities|gym|pool|laundry|washer|dryer|balcony|rooftop|storage|bike room|courtyard/,
  space: /bedrooms?|bathrooms?|\bbeds?\b|\bbaths?\b|\bsize\b|square|sq ft|spacious|\bfloor\b|ceilings|closet|layout/,
  noise: /noise|noisy|quiet|loud|soundproof/,
  management: /manage|management|owner|maintenance|repair|elevator|leasing|contact/,
  building: /packages?|deliveries|delivery|security|entry|keypad|fob|safe|safety/,
  location: /location|neighborhood|where|nearby|grocery|groceries|transit|commute|usc|campus|walkab|construction/,
  availability: /available|availability|vacan|move.in|lease|tour|visit/,
  reviews: /reviews?|residents?|feedback/,
  summary: /pros|cons\b|drawbacks?|strengths?|weakness|concerns?|trade.off|worth|summari[sz]e|summary|overview|tell me about|missing|three sentences/,
  advice: /what.*(?:ask|check|verify)|questions?.*(?:office|manager)|leasing office/,
};
export type AnswerTopic = keyof typeof topicPatterns;
export type ApartmentAnswer = { text: string; unitIds: string[]; topics: AnswerTopic[] };

/** Questions are read-only: never run their words through preference extraction. */
export function answerApartmentQuestion(text: string, source: Unit[], contextIds: string[] = [], assumptions: Record<string, CostAssumptions> = {}): ApartmentAnswer | null {
  const t = text.toLowerCase().replaceAll('’', "'");
  const normalized = t.replace(/[^a-z0-9]+/g, ' ').trim();
  const named = source.filter(u => normalized.includes(u.building.toLowerCase().replace(/[^a-z0-9]+/g, ' ')) || t.includes(u.id.toLowerCase()));
  if (/\b(?:increase|raise|lower|change|refresh|cheaper|prioritize|prefer|care more|save|add|book)\b|\b(?:find|show|search|recommend)\b.*(?:apartments?|homes?|matches|options)|\bcompare\b.*(?:first two|first and second)/.test(t)) return null;
  const question = /\?|\b(?:is|are|does|do|can|could|would|what|how|where|when|who|which|tell me|what about|and the|compare|summari[sz]e)\b/.test(t);
  const search = /\b(?:find|show|search|recommend|looking for|i (?:want|need)|prioritize|prefer|care more|increase|raise|lower|change|cheaper|refresh|save|add|plan|book)\b/.test(t);
  if (search && !/^(?:is|are|does|do|can|could|what|how|where|when|who|tell me|i want to (?:ask|know))\b/.test(t.trim())) return null;
  const topics = (Object.keys(topicPatterns) as AnswerTopic[]).filter(key => topicPatterns[key].test(t));
  if (!question && !named.length) return null;
  if (!question && !topics.length) return null;
  // Do not assign a question about an unknown named property to the first search result.
  const explicitName = text.match(/\b(?:at|in|about|of|for)\s+(?:the\s+)?([A-Z][\w'-]*(?:\s+[A-Z][\w'-]*)*)/)?.[1];
  const unknownNamed = !named.length && Boolean(explicitName) && !/^(?:USC|Downtown LA|LA|Parking|Rent|Sunlight)$/.test(explicitName ?? '');
  const ordered = contextIds.flatMap(id => { const unit = source.find(u => u.id === id); return unit ? [unit] : []; });
  const ordinal = /second|2nd/.test(t) ? 1 : /third|3rd/.test(t) ? 2 : 0;
  const comparing = /compare|which.*(?:better|brighter|lowest|cheapest|less|more)|both/.test(t);
  const inventoryQuestion = /which apartment.*(?:lowest|cheapest|better|brightest)/.test(t) && !named.length && !/these|those|one/.test(t);
  const contextualComparison = comparing && named.length === 1 && /\bit\b|\bthat\b|\bthis\b|\bwith\b/.test(t);
  const lightOfUnit = (u: Unit) => { const sc = scenarioFromUnit(u); return sc ? computeSun(sc, sc.orientation).intensity : -1; };
  const targets = inventoryQuestion ? [...source].sort((a, b) => topics.includes('cost') ? computeCost(a.cost, assumptions[a.id] ?? defaultAssumptions).monthlyTotal - computeCost(b.cost, assumptions[b.id] ?? defaultAssumptions).monthlyTotal : lightOfUnit(b) - lightOfUnit(a)).slice(0, 3) : contextualComparison ? [...new Map([...ordered.slice(0, 1), ...named].map(u => [u.id, u])).values()] : named.length ? named : unknownNamed ? [] : comparing || /first two|these apartments/.test(t) ? ordered.slice(0, 3) : ordered.slice(ordinal, ordinal + 1);
  if (!targets.length) return { text: 'Which apartment do you mean? Please name a home in the demo listings so I can answer from its details.', unitIds: [], topics };
  const responses = targets.slice(0, 3).map(unit => {
    const a = assumptions[unit.id] ?? defaultAssumptions;
    const cost = computeCost(unit.cost, a);
    const lines: string[] = [];
    const summary = propertySummary(unit, a);
    if (topics.includes('summary')) {
      if (/three sentences/.test(t)) return `**${unit.building} ${unit.unit} — Quick Summary**\n\nThis listed ${unit.sqft} sq ft ${unit.beds === 0 ? 'studio' : `${unit.beds}-bedroom`} features ${unit.features.join(', ')}. Its estimated monthly cost is **${money(cost.monthlyTotal)} before concessions**, and its listed sunlight is ${unit.sunlightSummary.toLowerCase()}. ${unit.petPolicy === 'unknown' ? 'Pet policy and pet fees are unknown, and ' : ''}Utilities, parking availability and lease terms need confirmation; these are fictional demo details.`;
      const sections = /biggest drawbacks|\bcons\b|concerns|weakness/.test(t) && !/pros|summari|summary|worth|missing/.test(t) ? [['Cons', summary.cons]] : [['Pros', summary.pros], ['Cons', summary.cons], ['Missing Information', summary.missing]];
      lines.push(...sections.map(([label, items]) => `**${label}**\n${(items as string[]).map(item => `- ${item}`).join('\n')}`), `**Overall:** ${summary.takeaway}`);
    }
    if (topics.includes('advice')) lines.push(`**Ask the leasing office**\n${summary.missing.map(item => `- Confirm: ${item}.`).join('\n')}\n- Request an itemized monthly bill and written credit schedule.\n- Visit at your preferred time to check sunlight and noise.`);
    const info = (pattern: RegExp) => unit.building_info.filter(row => pattern.test(row.label)).map(row => `${row.label}: ${row.value} (${row.source}).`).join(' ');
    const reviews = (pattern: RegExp) => unit.reviews.filter(review => pattern.test(review.topic)).map(review => `Resident report (${review.date}): “${review.text}”`).join(' ');
    if (topics.includes('sunlight')) lines.push(`**Sunlight**\n- Window orientation: **${unit.orientation}-facing**, floor ${unit.floor}.\n- ${unit.sunlightSummary}.\n- **${unit.obstructed ? 'Limited direct natural sunlight despite the window orientation; a neighboring building blocks direct light.' : unit.sunlightSummary + '; no main-window obstruction is listed.'}**\n${reviews(/light/i)}\nSunlight is an estimated preview, not measured or guaranteed; check the Sunlight Simulation and visit at the time of day you care about.`);
    if (topics.includes('views')) lines.push(unit.windows.map(w => `${w.label}: ${w.view}.`).join(' '));
    if (topics.includes('cost')) {
      lines.push(`**Estimated Monthly Cost**\n- Base rent is ${money(cost.rent)}/month.\n- Estimated additional monthly expenses: **${money(cost.monthlyTotal - cost.rent)}**.\n- **Estimated monthly total: ${money(cost.monthlyTotal)} before concessions**.\n- Breakdown: rent + ${money(cost.requiredFees)} required fees + ${money(cost.utilities)} estimated utilities + ${money(cost.insurance)} insurance${a.parkingOn ? ` + ${money(cost.parking)} parking` : ''}${a.petOn ? ` + ${money(cost.petRent)} known pet rent` : ''}.\n${a.parkingOn ? '' : 'Optional parking is not included. '}${a.petOn ? '' : 'Pet rent is not included. '}${cost.edited ? 'This uses your edited calculator assumptions. ' : ''}${cost.incomplete ? `Incomplete estimate: ${cost.unknowns.join(', ')} unknown; the total may increase. ` : ''}Actual payments may vary with utilities, optional services and how concessions are applied.`);
      if (/deposit|move.in/.test(t)) lines.push(`Listed deposits: ${money(cost.moveInRefundable)} refundable and ${money(cost.moveInNonRefundable)} nonrefundable (${money(cost.moveInTotal)} combined), separate from monthly rent. Other move-in charges need confirmation.`);
      lines.push(cost.totalCredits ? `**Rent promotion**\n- ${unit.cost.credits.map(c => `${money(c.amount)} credit in month ${c.month}`).join('; ')}; subject to confirmation.\n- Listed credits total ${money(cost.totalCredits)} across months ${unit.cost.credits.map(c => c.month).join(', ')}. The ${cost.leaseMonths}-month lease-average estimate is ${money(cost.leaseAverage, true)}/month; regular monthly payments return after credits end. Confirm eligibility in writing.` : 'No rent concession is listed.');
    }
    if (topics.includes('pets')) lines.push(unit.petPolicy === 'unknown' ? `The pet policy is unknown, and listed pet rent is ${unit.cost.petRent === 'unknown' ? 'also unknown' : money(unit.cost.petRent) + '/month'}. I cannot confirm pets are allowed; ask the manager about restrictions and charges.` : `Listed pet policy: ${unit.petPolicy}. Listed pet rent: ${unit.cost.petRent === 'unknown' ? 'unknown' : money(unit.cost.petRent) + '/month'}. Confirm eligibility, restrictions and any deposits with the manager.`);
    if (topics.includes('parking')) lines.push(`Listed parking: ${unit.parkingPolicy}. Listed parking charge: ${unit.cost.parking === 'unknown' ? 'unknown' : money(unit.cost.parking) + '/month'}. ${/waitlist|first.come|unknown/i.test(unit.parkingPolicy) ? 'A space is not guaranteed; current availability and waitlist length are unknown. ' : 'Confirm current space availability. '}${info(/guest parking/i)}`);
    if (topics.includes('amenities')) {
      const requested = ['gym', 'pool', 'laundry', 'washer', 'dryer', 'balcony', 'rooftop', 'storage', 'bike room', 'courtyard'].filter(x => t.includes(x));
      const listed = [...new Set([...unit.amenities, ...unit.features])];
      lines.push(`Listed amenities and features: ${listed.join(', ')}. ${requested.filter(x => !listed.some(item => item.toLowerCase().includes(x))).map(x => `${x} is not listed, so I cannot confirm it is available.`).join(' ')} ${info(/amenity hours/i)}`);
    }
    if (topics.includes('space')) lines.push(`${unit.beds === 0 ? 'Studio' : `${unit.beds} bedroom(s)`}, ${unit.baths} bathroom(s), ${unit.sqft} sq ft, floor ${unit.floor}. Features: ${unit.features.join(', ')}. Exact room measurements are not provided.`);
    if (topics.includes('noise')) lines.push(`${unit.noiseNote ? `The listing reports: ${unit.noiseNote}.` : 'No noise note is listed; that does not prove the apartment is quiet.'} ${reviews(/noise/i)} Quietness and soundproofing are not measured; check during a personal visit.`);
    if (topics.includes('management')) lines.push(unit.management ? `Listed manager: ${unit.management.manager}. Owner: ${unit.management.owner}. Source: ${unit.management.source}, dated ${unit.management.date}. ${info(/maintenance|leasing contact/i)} These reports do not confirm current repair status or management quality.` : 'Management and ownership are not listed on the official page.');
    if (topics.includes('building')) lines.push(`${info(/packages|delivery|security/i)} ${/safe|safety|security/.test(t) ? 'Entry features are not a safety rating; neighborhood safety and current security performance are unverified.' : ''}`);
    if (topics.includes('location')) {
      const relevant = /grocery|groceries/.test(t) ? unit.pois.filter(p => p.kind === 'grocery') : /construction/.test(t) ? unit.pois.filter(p => p.kind === 'construction') : /transit|commute|usc|campus/.test(t) ? unit.pois.filter(p => p.kind === 'transit') : unit.pois;
      lines.push(`The listed neighborhood is ${unit.neighborhood}. ${relevant.map(p => `${p.name}, ${p.distanceMi} mi away: ${p.detail} (${p.source}, ${p.date})${p.status ? '; ' + p.status : ''}.`).join(' ')} ${/commute|usc|campus|minutes|walk/.test(t) ? 'Destination-specific travel times and USC proximity are unavailable; nearby transit is not a verified commute estimate.' : ''}`);
    }
    if (topics.includes('availability')) lines.push(`The demo listing says “${unit.availability}” and lists a ${unit.cost.leaseMonths}-month lease. This is not a live vacancy check${/\d{4}/.test(unit.availability) ? '' : ', and the availability year is unspecified'}. Confirm move-in timing and lease options with the manager.${/tour|visit/.test(t) ? ' You can add a personal tour plan, but it does not book an appointment.' : ''}`);
    if (topics.includes('reviews')) lines.push(unit.reviews.length ? unit.reviews.map(r => `${r.topic} — ${r.standing}, ${r.date} (${r.source}): “${r.text}”`).join(' ') : 'No resident reviews are provided.');
    if (!lines.length) lines.push(/tell me about|overview|summari[sz]e/.test(t) ? `${unit.beds === 0 ? 'Studio' : `${unit.beds}-bedroom`} apartment with ${unit.baths} bathroom(s), ${unit.sqft} sq ft, in ${unit.neighborhood}. Base rent: ${money(cost.rent)}/month. ${unit.sunlightSummary}. Features: ${unit.features.join(', ')}. Current availability and suitability need confirmation.` : 'That detail is not provided in the demo listing, so I cannot confirm it. Please check with the manager rather than treating an estimate as a fact.');
    if (topics.includes('cost') && topics.includes('sunlight')) {
      const monthly = lines.findIndex(line => line.startsWith('**Estimated Monthly Cost**'));
      if (monthly >= 0) lines.unshift(...lines.splice(monthly, 1));
    }
    return `**${unit.building} ${unit.unit}${topics.includes('summary') ? ' — Quick Summary' : topics.includes('cost') && topics.includes('sunlight') ? ' — Monthly Cost & Sunlight' : ''}**\n\n${lines.filter(Boolean).join('\n\n')}`;
  });
  const comparison = comparing && targets.length > 1 ? `**Comparison**\n${topics.includes('sunlight') || !topics.length ? `- ${targets.map(u => `**${u.building} ${u.unit}**: ${u.sunlightSummary}${u.obstructed ? '; substantial main-window obstruction' : '; no main-window obstruction listed'}`).join('\n- ')}. Orientation and obstruction favor the unobstructed home for direct light at its stated time of day, not every hour; no measured sunlight hours are available.\n` : ''}${topics.includes('cost') || !topics.length ? `- ${targets.map(u => `**${u.building}**: ${money(computeCost(u.cost, assumptions[u.id] ?? defaultAssumptions).monthlyTotal)} estimated monthly total before concessions`).join('; ')}.\n` : ''}${!topics.length ? targets.map(u => `- ${u.building}: ${u.sqft} sq ft; ${u.features.join(', ')}; parking: ${u.parkingPolicy}; pets: ${u.petPolicy}.`).join('\n') : ''}` : '';
  const lowest = inventoryQuestion && topics.includes('cost') && targets[0] ? `**${targets[0].building} ${targets[0].unit} has the lowest known estimated monthly cost in the listed inventory: ${money(computeCost(targets[0].cost, assumptions[targets[0].id] ?? defaultAssumptions).monthlyTotal)} before concessions.** Optional parking, pet charges and unknown fees can change the ranking.\n\n` : '';
  const unobstructed = targets.filter(unit => !unit.obstructed);
  const lightConclusion = comparing && topics.includes('sunlight') && unobstructed.length === 1 && targets.some(unit => unit.obstructed) ? `**${unobstructed[0]?.building} has the better listed direct-light outlook: ${unobstructed[0]?.sunlightSummary.toLowerCase()}.** ${targets.filter(unit => unit.obstructed).map(unit => `${unit.building} has substantial main-window obstruction`).join('; ')}. This is a listing-based trade-off, not a measured guarantee.\n\n` : '';
  return { text: `${lowest}${lightConclusion}${comparison ? comparison + '\n\n' : ''}${responses.join('\n\n')}\n\nDemo Data — fictional listing information, not independently verified.`, unitIds: targets.slice(0, 3).map(u => u.id), topics };
}