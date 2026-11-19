import { useCallback, useEffect, useRef, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import type { UIMessage, ChatStatus } from 'ai';
import { criteriaSchema, emptyCriteria, type SearchCriteria } from './apartment-search';
import { useStore } from './store';
import { useRenter } from '@/components/RenterProvider';
import { isNoiseVerification } from './mock-tools';
import { conversationSchema, emptyConversation, conversationalTurn, personalizedSearch, conversationalRecommendations, resolveTargets, type ConversationPreferences } from './conversation-engine';
import { money } from './cost';
import { answerApartmentQuestion } from './apartment-answers';
import { clearedChatRecord } from './privacy-data';
import { failedProximity, proximityCacheKey, proximityLimitation, proximityResolutionSchema, proximityRuleLabel, type ProximityResolution } from './search-proximity';
import { destinationRequests, destinationResolution } from './multi-proximity';
import { resolveApartmentProximity } from './places-proximity.functions';
import { amenityEvidence } from './search-amenities';
import { mustHaveGaps } from './search-priorities';

const KEY = 'lease-lens-ai-search-v1';
export function useApartmentChat(visibleIds: string[] | (() => string[]), comparisonMode = false) {
  const { state, toggleSave, isSaved, planTour } = useStore();
  const renter = useRenter();
  const lookupProximity = useServerFn(resolveApartmentProximity);
  const proximityCache = useRef(new Map<string, ProximityResolution>());
  const [messages, setMessages] = useState<UIMessage[]>([]);
  const [criteria, setCriteria] = useState<SearchCriteria>(emptyCriteria);
  const [preferences, setPreferences] = useState<ConversationPreferences>(emptyConversation);
  const [status, setStatus] = useState<ChatStatus>('ready');
  const [error, setError] = useState('');
  const [storageError, setStorageError] = useState('');
  const [ready, setReady] = useState(false);
  const abort = useRef<AbortController | null>(null);
  const failedRequest = useRef<{ content: string; messageId: string } | null>(null);
  const textarea = useRef<HTMLTextAreaElement | null>(null);
  const messagesRef = useRef(messages); messagesRef.current = messages;
  const idsRef = useRef<string[]>([]);
  const remoteWrite = useRef(false);
  const suppressProfileDefaults = useRef(false);
  useEffect(() => {
    const receive = (event: StorageEvent) => {
      if (event.key !== KEY || !event.newValue) return;
      try {
        const saved = JSON.parse(event.newValue);
        const c = criteriaSchema.safeParse(saved.criteria);
        const p = conversationSchema.safeParse(saved.preferences);
        if (!c.success || !p.success || !Array.isArray(saved.messages)) return;
        if (abort.current && saved.messages.length) return;
        if (!saved.messages.length) { abort.current?.abort(); failedRequest.current = null; suppressProfileDefaults.current = true; setError(''); setStatus('ready'); }
        remoteWrite.current = true;
        setCriteria(c.data); setPreferences(p.data);
        setMessages(saved.messages.filter((m: UIMessage) => m && typeof m.id === 'string' && ['user', 'assistant'].includes(m.role) && Array.isArray(m.parts)));
        if (Array.isArray(saved.recommendationIds)) idsRef.current = saved.recommendationIds.filter((id: unknown) => typeof id === 'string');
      } catch { /* ignore invalid remote conversation */ }
    };
    window.addEventListener('storage', receive);
    return () => window.removeEventListener('storage', receive);
  }, []);
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) || 'null');
      const c = criteriaSchema.safeParse(saved?.criteria);
      if (c.success) suppressProfileDefaults.current = true;
      setCriteria(c.success ? c.data : renter.preferences);
      const p = conversationSchema.safeParse(saved?.preferences);
      if (p.success) setPreferences(p.data);
      if (Array.isArray(saved?.messages)) setMessages(saved.messages.filter((m: UIMessage) => m && typeof m.id === 'string' && ['user', 'assistant'].includes(m.role) && Array.isArray(m.parts)));
      if (Array.isArray(saved?.recommendationIds)) idsRef.current = saved.recommendationIds.filter((id: unknown) => typeof id === 'string');
    } catch { setStorageError('Browser history is unavailable. This search will remain in this session.'); }
    setReady(true);
    return () => abort.current?.abort();
  }, []);
  useEffect(() => {
    if (!ready || status === 'submitted') return;
    if (remoteWrite.current) { remoteWrite.current = false; return; }
    try { localStorage.setItem(KEY, JSON.stringify({ messages, criteria, preferences, recommendationIds: idsRef.current })); }
    catch { setStorageError('Browser history could not be saved. This search remains in this session.'); }
  }, [messages, criteria, preferences, ready, status]);
  useEffect(() => {
    if (renter.ready && ready && !messagesRef.current.length && !suppressProfileDefaults.current) setCriteria(renter.preferences);
  }, [renter.ready, renter.preferences, ready]);
  useEffect(() => {
    const receive = (event: Event) => { if (event instanceof CustomEvent) { const c = criteriaSchema.safeParse(event.detail); if (c.success) { setCriteria(c.data); setPreferences(emptyConversation); } } };
    window.addEventListener('lease-preferences', receive);
    return () => window.removeEventListener('lease-preferences', receive);
  }, []);
  const send = useCallback(async (content: string) => {
    if (!content.trim()) return;
    abort.current?.abort();
    const controller = new AbortController(); abort.current = controller;
    setError(''); setStatus('submitted');
    const user: UIMessage = { id: crypto.randomUUID(), role: 'user', parts: [{ type: 'text', text: content }] };
    failedRequest.current = { content, messageId: user.id };
    const history = [...messagesRef.current, user]; messagesRef.current = history; setMessages(history);
    try {
      // Local conversational delay; only proximity requests use the authenticated Places lookup.
      await new Promise<void>(resolve => { const timer = setTimeout(resolve, 380); controller.signal.addEventListener('abort', () => { clearTimeout(timer); resolve(); }, { once: true }); });
      if (controller.signal.aborted) return;
      const { units } = await import('./data');
      const id = crypto.randomUUID();
      const previousAnswer = [...history].reverse().filter(m => m.role === 'assistant').flatMap(m => m.parts).find(part => part.type === 'data-apartment-answer' || part.type === 'dynamic-tool' && part.toolName === 'search_apartments');
      const contextIds = previousAnswer?.type === 'data-apartment-answer' && typeof previousAnswer.data === 'object' && previousAnswer.data !== null && 'unitIds' in previousAnswer.data && Array.isArray(previousAnswer.data.unitIds)
        ? previousAnswer.data.unitIds.filter((value: unknown): value is string => typeof value === 'string')
        : idsRef.current;
      const answer = answerApartmentQuestion(content, units, contextIds, state.costAssumptions);
      if (answer && !isNoiseVerification(content)) {
        const reply: UIMessage = { id, role: 'assistant', parts: [{ type: 'text', text: answer.text }, { type: 'data-apartment-answer', data: answer }] };
        messagesRef.current = [...history, reply]; setMessages(messagesRef.current); failedRequest.current = null; return;
      }
      if (isNoiseVerification(content)) {
        const reply: UIMessage = { id, role: 'assistant', parts: [{ type: 'text', text: answer?.text ?? "I can't confirm whether Solana Court 804 is quiet at night. The fictional listing reports street noise on the west face on Friday–Saturday nights. I can help you verify it before deciding." }, ...(answer ? [{ type: 'data-apartment-answer' as const, data: answer }] : []), { type: 'dynamic-tool', toolName: 'verify_property', toolCallId: id, state: 'output-available', input: { request: content }, output: { unitId: 'solana-804' } }] };
        messagesRef.current = [...history, reply]; setMessages(messagesRef.current); failedRequest.current = null; return;
      }
      const turn = conversationalTurn(content, criteria, preferences, renter.preferences);
      setCriteria(turn.criteria); setPreferences(turn.preferences);
      // Publish housing candidates first; Places uncertainty never replaces the listings.
      const provisional = conversationalRecommendations(units, turn.criteria, turn.preferences, state.costAssumptions, state.sunScenarios);
      const provisionalTool: UIMessage['parts'][number] = { type: 'dynamic-tool', toolName: 'search_apartments', toolCallId: id, state: 'output-available', input: turn.criteria, output: { matchedIds: provisional.map(m => m.unit.id), criteria: turn.criteria, personalization: turn.preferences, assumptions: state.costAssumptions, scenarios: state.sunScenarios, proximityResolution: null } };
      messagesRef.current = [...history, { id, role: 'assistant', parts: [{ type: 'text', text: turn.text }, ...(turn.clarify ? [{ type: 'data-question' as const, data: turn.preferences.pending }] : []), provisionalTool] }];
      setMessages(messagesRef.current);
      // Core results and controls are ready; optional Places evidence may arrive later.
      idsRef.current = provisional.map(m => m.unit.id);
      setStatus('ready');
      let proximityResolution: ProximityResolution | null = null;
      // Budget/priority clarification does not block independent place evidence.
      if (turn.criteria.proximity) {
        const resolutions: ProximityResolution[] = [];
        // At most eight deduplicated destinations; sequential lookups keep paid fan-out bounded.
        for (const request of destinationRequests(turn.criteria.proximity)) {
          if (controller.signal.aborted) return;
          const cacheKey = proximityCacheKey(request, turn.criteria.location);
          let resolved = proximityCache.current.get(cacheKey) ?? null;
          if (!resolved) {
            for (const message of [...history].reverse()) {
              for (const part of message.parts) {
                if (part.type !== 'dynamic-tool' || part.toolName !== 'search_apartments' || part.state !== 'output-available' || typeof part.output !== 'object' || part.output === null) continue;
                const saved = proximityResolutionSchema.safeParse((part.output as Record<string, unknown>)['proximityResolution']);
                const found = saved.success ? destinationResolution(saved.data, request.destination) : null;
                if (found?.status === 'resolved' && found.location === turn.criteria.location) { resolved = found; break; }
              }
              if (resolved) break;
            }
          }
          if (!resolved) {
            try { resolved = await lookupProximity({ data: { request, location: turn.criteria.location } }); }
            catch (failure) {
              const detail = failure instanceof Error ? failure.message : 'The Places request failed';
              resolved = failedProximity(request, turn.criteria.location, 'Downtown Los Angeles', /unauthorized|not authenticated|auth session|jwt|sign.?in/i.test(detail)
                ? 'Sign in to use real Google Places lookups. No destination or distance was verified; your other filters are unchanged.'
                : `Google Places lookup could not complete: ${detail.slice(0, 700)}. No destination or distance was verified; your other filters are unchanged.`);
            }
          }
          if (resolved.status === 'resolved') proximityCache.current.set(cacheKey, resolved);
          resolutions.push(resolved);
        }
        const [first, ...additional] = resolutions;
        proximityResolution = first ? { ...first, ...(additional.length ? { additional } : {}) } : null;
      }
      if (controller.signal.aborted) return;
      let parts: UIMessage['parts'] = [{ type: 'text', text: turn.text }];
      if (turn.clarify) {
        const recommendations = conversationalRecommendations(units, turn.criteria, turn.preferences, state.costAssumptions, state.sunScenarios, proximityResolution);
        parts.push({ type: 'data-question', data: turn.preferences.pending }, { ...provisionalTool, output: { matchedIds: recommendations.map(m => m.unit.id), criteria: turn.criteria, personalization: turn.preferences, assumptions: state.costAssumptions, scenarios: state.sunScenarios, proximityResolution } });
      }
      if (!turn.clarify) {
        const outcome = personalizedSearch(units, turn.criteria, turn.preferences, state.costAssumptions, comparisonMode ? state.compareScenarios : state.sunScenarios, proximityResolution);
        const ordered = idsRef.current.length ? idsRef.current : comparisonMode ? state.compare : typeof visibleIds === 'function' ? visibleIds() : visibleIds;
        const targets = resolveTargets(content, ordered, units);
        const save = /\bsave\b|saved list/i.test(content);
        const compare = /\bcompare\b/i.test(content);
        const tour = /\btour\b|visit plan/i.test(content);
        if (save) targets.forEach(target => { if (!isSaved(target)) toggleSave(target); });
        if (tour) targets.forEach(target => { if (!state.tours.some(t => t.unitId === target && !t.completed)) planTour(target, '', ''); });
        const action = save || compare || tour;
        const recommendations = conversationalRecommendations(units, turn.criteria, turn.preferences, state.costAssumptions, comparisonMode ? state.compareScenarios : state.sunScenarios, proximityResolution);
        const recommended = compare ? targets.flatMap(target => { const m = recommendations.find(m => m.unit.id === target); return m ? [m] : []; }) : recommendations;
        const chosen = recommended;
        if (!action) idsRef.current = chosen.map(m => m.unit.id);
        const changes = [save && targets.length ? 'Saved your selected home to Saved listings.' : '', tour && targets.length ? 'Added an unscheduled personal tour plan to Tour Plan and Calendar. Choose a date and time there; no appointment is booked.' : '', compare && targets.length ? 'Use Add to Compare on each apartment card to select homes for the comparison table. Your existing selections are unchanged.' : ''].filter(Boolean).join(' ');
        const explanation = proximityResolution?.status === 'ambiguous'
          ? `${proximityResolution.message} ${proximityResolution.candidates.map(place => `${place.name} — ${place.address}`).join('; ')}. Your apartment requirements are preserved.`
          : proximityResolution?.status === 'not_found'
            ? proximityResolution.message
            : chosen.length ? `Here ${chosen.length === 1 ? 'is your eligible match' : `are ${chosen.length} eligible demo homes`}. ${chosen.map(m => `${m.unit.building}: ${money(m.cost.monthlyTotal)} known monthly total, ${m.score}% estimated fit`).join('; ')}. ${turn.criteria.sunlight !== 'any' ? 'Sunlight ranking uses the existing simulation, not measured performance. ' : ''}${/USC/i.test(turn.criteria.location) ? 'USC commute estimates are unavailable, so I cannot identify a fastest campus commute or confirm these homes are near USC. ' : ''}${chosen[0]?.tradeoffs[0] ? `A trade-off for the first home: ${chosen[0].tradeoffs[0]}.` : 'Availability and quietness need verification.'}` : `No demo homes satisfy the known constraints. ${[...new Set(outcome.excluded.flatMap(e => e.reasons))].slice(0, 3).join('; ')}. You can revise a must-have, raise the budget, adjust the distance radius, or consider a studio; I have not relaxed your requirements.`;
        const olive = chosen.find(m => m.unit.id === 'olive-306');
        const classroomExplanation = `Here are ${chosen.length} demo options to compare. Olive Yard is ${olive?.alternativeReasons.length ? `an alternative, not a full match: ${olive.alternativeReasons.join('; ')}` : 'included using its existing listing facts'}.${olive ? ` ${olive.unit.sunlightSummary}.` : ''} ${/usc|campus/i.test(turn.criteria.location) ? "USC proximity and travel times remain unverified." : "Destination-specific travel times remain unavailable."}`;
        const unconfirmed = chosen.some(m => mustHaveGaps(m.unit, turn.criteria, state.costAssumptions, m.proximity).length > 0 || m.unknowns.some(x => /needs confirmation|inclusion in unit|not guaranteed|eligibility|proximity is unconfirmed/i.test(x)));
        const qualifiedExplanation = unconfirmed ? explanation.replace(/eligible demo homes/g, 'candidate homes — not confirmed full matches').replace(/eligible match/g, 'candidate — not a confirmed full match') : explanation;
        const noConfirmedAmenities = turn.criteria.amenities.length > 0 && !outcome.matches.some(m => turn.criteria.amenities.every(name => amenityEvidence(m.unit, name).status === 'confirmed'));
        const proximityText = destinationRequests(turn.criteria.proximity).map(r => { const found = destinationResolution(proximityResolution, r.destination); return found?.status === 'resolved' ? `${found.message} ${proximityRuleLabel(r)}. Distances are straight-line, not travel routes.` : proximityLimitation(r, found); }).join('\n\n');
        const text = [turn.acknowledgement, changes, proximityText, noConfirmedAmenities ? `No listing confirms all required amenities: ${turn.criteria.amenities.join(', ')}. Some source records omit amenities or advertise apartment features only at property level. You can choose to change an amenity requirement in a follow-up; I have not removed any.` : '', unconfirmed ? 'Required amenities or eligibility with missing information remain unconfirmed; check each card’s preference details. No requirements were removed.' : '', action && !targets.length ? 'There is no recommendation selected yet. Find a match first.' : '', !action || compare ? turn.preferences.classroom && chosen.some(m => m.unit.id === 'olive-306') ? classroomExplanation : qualifiedExplanation : 'This action is saved in this browser only.'].filter(Boolean).join('\n\n');
        parts = [{ type: 'text', text }];
        if (!action || compare) parts.push({ type: 'dynamic-tool', toolName: 'search_apartments', toolCallId: id, state: 'output-available', input: turn.criteria, output: { matchedIds: chosen.map(m => m.unit.id), criteria: turn.criteria, personalization: turn.preferences, assumptions: state.costAssumptions, scenarios: comparisonMode ? state.compareScenarios : state.sunScenarios, proximityResolution, excluded: outcome.excluded, action: compare ? 'compare' : 'search' } });
      }
      const reply: UIMessage = { id, role: 'assistant', parts };
      messagesRef.current = [...history, reply]; setMessages(messagesRef.current); failedRequest.current = null;
    } catch (failure) { if (!controller.signal.aborted) setError(failure instanceof Error ? failure.message : 'The local assistant could not finish. Your conversation is preserved.'); }
    finally { if (abort.current === controller) { abort.current = null; setStatus('ready'); } }
  }, [criteria, preferences, renter.preferences, state, visibleIds, comparisonMode, toggleSave, isSaved, planTour, lookupProximity]);
  const retry = () => {
    const request = failedRequest.current;
    if (!request || abort.current) return;
    messagesRef.current = messagesRef.current.filter(message => message.id !== request.messageId);
    setMessages(messagesRef.current);
    void send(request.content);
  };
  const reset = () => { failedRequest.current = null; abort.current?.abort(); messagesRef.current = []; idsRef.current = []; setMessages([]); setCriteria(renter.preferences); setPreferences(emptyConversation); setError(''); setStatus('ready'); };
  const clearHistory = () => {
    const cleared = clearedChatRecord();
    // Write first: storage errors must not be reported as successful deletion.
    localStorage.setItem(KEY, JSON.stringify(cleared));
    suppressProfileDefaults.current = true; failedRequest.current = null; abort.current?.abort();
    messagesRef.current = []; idsRef.current = []; setMessages([]); setCriteria(cleared.criteria); setPreferences(cleared.preferences); setError(''); setStorageError(''); setStatus('ready');
  };
  const profileWelcome = `Hey! ${renter.preferences.budget !== null ? `Your profile budget is ${money(renter.preferences.budget)}/month. ` : ''}${renter.preferences.location ? `You prefer ${renter.preferences.location}. ` : ''}${renter.preferences.sunlight !== 'any' ? `I’ll keep your ${renter.preferences.sunlight} sunlight preference in mind. ` : ''}What would you like to find?`;
  const reopenSearch = (messageId: string) => {
    if (abort.current) return false;
    const history = messagesRef.current;
    const index = history.findIndex(message => message.id === messageId);
    const user = history[index];
    const reply = history.slice(index + 1).find(message => message.role === 'assistant');
    const tool = reply?.parts.find(part => part.type === 'dynamic-tool' && part.toolName === 'search_apartments' && part.state === 'output-available');
    if (!user || user.role !== 'user' || !reply || tool?.type !== 'dynamic-tool' || typeof tool.output !== 'object' || tool.output === null) return false;
    const output = tool.output as Record<string, unknown>;
    const c = criteriaSchema.safeParse(output['criteria']), p = conversationSchema.safeParse(output['personalization']);
    if (!c.success || !p.success) return false;
    setCriteria(c.data); setPreferences(p.data);
    idsRef.current = Array.isArray(output['matchedIds']) ? output['matchedIds'].filter((id): id is string => typeof id === 'string') : [];
    messagesRef.current = [...history, { ...user, id: crypto.randomUUID() }, { ...reply, id: crypto.randomUUID() }];
    setMessages(messagesRef.current); return true;
  };
  return { messages, criteria, setCriteria, preferences, setPreferences, reopenSearch, profileWelcome, status, error, storageError, ready, send, retry, reset, clearHistory, textarea, stop: () => abort.current?.abort(), confirmLocal: (text: string) => { const m: UIMessage = { id: crypto.randomUUID(), role: 'assistant', parts: [{ type: 'text', text: `${text} This is a local demo action; nothing was sent or booked.` }] }; messagesRef.current = [...messagesRef.current, m]; setMessages(messagesRef.current); } };
}
