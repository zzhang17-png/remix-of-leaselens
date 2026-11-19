import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { ArrowLeft, RotateCcw, SlidersHorizontal } from 'lucide-react';
import { LeaseLensLogo } from './LeaseLensLogo';
import { useWorkspace } from './ApartmentWorkspace';
import { useStore } from '@/lib/store';
import { units } from '@/lib/data';
import { chatRecommendations } from '@/lib/chat-recommendations';
import { mustHaveGaps, requiredCriteria } from '@/lib/search-priorities';
import { Button, Field, Select, Pill } from './ui';
import { ApartmentConversation } from './ApartmentConversation';
import { AgentActions } from './DemoToolsProvider';
import { UnitCard } from './UnitCard';
import { EssentialFilters } from './EssentialFilters';
import { zeroMatchAdjustments } from '@/lib/preference-status';
import type { SearchCriteria } from '@/lib/apartment-search';
import { ApartmentSearchBar } from './ApartmentSearchBar';
import { SearchPriorityRow } from './SearchPriorityRow';
import { SearchBuildingCards } from './SearchBuildingCards';
import { PropertyAnswerText } from './PropertyAnswerText';
import { ProximitySearchSummary } from './ProximitySearchSummary';
import { destinationRequests, destinationResolution, joinDestinations } from '@/lib/multi-proximity';
import { proximityResolutionSchema } from '@/lib/search-proximity';
import { latestSearchRequest } from '@/lib/search-request';
import { money } from '@/lib/cost';

export function DesktopApartmentSearch({ onClose }: { onClose?: () => void; onVoice?: () => void }) {
  const { chat } = useWorkspace();
  const { state } = useStore();
  const [draft, setDraft] = useState('');
  const main = useRef<HTMLElement>(null);
  const [editing, setEditing] = useState(false);
  const [editingPlaces, setEditingPlaces] = useState(false);
  const [refreshQueued, setRefreshQueued] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const activeTurn = [...chat.messages].reverse().find(message => message.role === 'assistant');
  const submitted = latestSearchRequest(chat.messages);
  const busy = chat.status === 'submitted' || chat.status === 'streaming';
  const c = chat.criteria;
  const pending = chat.preferences.pending;
  const latestResult = activeTurn?.parts.find(part => part.type === 'dynamic-tool' && part.toolName === 'search_apartments' && part.state === 'output-available');
  const parsedProximity = latestResult?.type === 'dynamic-tool' && typeof latestResult.output === 'object' && latestResult.output !== null ? proximityResolutionSchema.safeParse((latestResult.output as Record<string, unknown>)['proximityResolution']) : null;
  const proximityResolution = parsedProximity?.success ? parsedProximity.data : null;
  const answerPart = activeTurn?.parts.find(part => part.type === 'data-apartment-answer');
  const informational = Boolean(answerPart);
  const answerIds = answerPart?.type === 'data-apartment-answer' && typeof answerPart.data === 'object' && answerPart.data !== null && 'unitIds' in answerPart.data && Array.isArray(answerPart.data.unitIds) ? answerPart.data.unitIds : [];
  const matches = latestResult?.type === 'dynamic-tool' && pending === 'none' ? chatRecommendations(latestResult.output, units, state.costAssumptions, state.sunScenarios) : [];
  useEffect(() => { setDraft(submitted); }, [submitted]);
  useLayoutEffect(() => { if (main.current) main.current.scrollTop = 0; }, [activeTurn?.id]);
  const send = async (text: string) => { if (!text.trim() || busy) return; await chat.send(text); };
  const updateCriteria = (next: SearchCriteria) => { chat.setCriteria(next); setRefreshQueued(true); };
  useEffect(() => { if (!refreshQueued || busy) return; setRefreshQueued(false); setPicked([]); void chat.send('Refresh recommendations using my updated preferences'); }, [refreshQueued, busy, chat.send]);
  const unresolvedPlace = [proximityResolution, ...(proximityResolution?.additional ?? [])].find(r => r && ['ambiguous', 'not_found', 'failed'].includes(r.status));
  const noMatches = Boolean(latestResult) && pending === 'none' && !informational && !busy && matches.length === 0 && !['ambiguous', 'not_found'].includes(unresolvedPlace?.status ?? '');
  const adjustments = noMatches ? zeroMatchAdjustments(units, requiredCriteria(c), state.costAssumptions, proximityResolution) : [];
  const destination = c.proximity?.destination ?? (/usc/i.test(c.location) ? 'USC' : '');
  const unverifiedDistance = Boolean(destination) && (c.proximity ? proximityResolution?.status !== 'resolved' || matches.some(m => m.proximity?.status === 'unknown') : true) && (c.proximity ? c.importance?.['proximity'] ?? 'must' : c.importance?.['location'] ?? 'must') === 'must';
  const unconfirmed = matches.some(m => mustHaveGaps(m.unit, c, state.costAssumptions, m.proximity).length > 0 || m.alternativeReasons.length > 0);
  const text = activeTurn?.parts.filter(part => part.type === 'text').map(part => part.text).join('\n') ?? '';
  const conflicts = latestResult?.type === 'dynamic-tool' && typeof latestResult.output === 'object' && latestResult.output !== null && 'excluded' in latestResult.output && Array.isArray(latestResult.output.excluded) ? [...new Set(latestResult.output.excluded.flatMap((entry: unknown) => typeof entry === 'object' && entry !== null && 'reasons' in entry && Array.isArray(entry.reasons) ? entry.reasons.filter((reason: unknown): reason is string => typeof reason === 'string') : []))].slice(0, 6) : [];
  return <div className="desktop-ai flex flex-col bg-background">
    <header className="flex shrink-0 items-center justify-between gap-3 border-b border-border bg-card px-5 py-3">
      <Link to="/" onClick={onClose} aria-label="LeaseLens homepage" className="flex items-center gap-2 text-primary"><LeaseLensLogo/></Link>
      <div className="flex items-center gap-2"><Pill tone="sage">Local demo</Pill>{onClose ? <Button variant="ghost" size="sm" onClick={onClose}><ArrowLeft className="size-4"/>Back</Button> : <Link to="/" className="inline-flex min-h-10 items-center gap-2 text-sm"><ArrowLeft className="size-4"/>Discover</Link>}</div>
    </header>
    <main ref={main} aria-label="Apartment search content" className="desktop-ai-main min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto w-full max-w-[1200px] space-y-4 px-4 py-5 md:px-6">
        <ApartmentSearchBar label="Edit apartment search" value={draft} onChange={setDraft} onSubmit={() => void send(draft)} disabled={busy || !chat.ready}/>
        <section aria-label="Results summary" className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            {busy ? <p role="status" className="text-sm text-muted-foreground">Updating your search…</p> : informational ? <PropertyAnswerText text={text}/> : pending !== 'none' ? <ApartmentConversation messages={chat.messages} busy={busy} ready={chat.ready} pending={pending} focus send={value => void send(value)}/> : <><h2 className="text-lg font-semibold">{unresolvedPlace?.status === 'ambiguous' ? 'Choose a destination to continue' : unresolvedPlace?.status === 'not_found' ? 'No matching places found' : unresolvedPlace?.status === 'failed' ? 'Place lookup failed — proximity unverified' : noMatches ? 'No matching listings' : unverifiedDistance ? `Possible alternatives — distance to ${destination} unverified` : unconfirmed ? 'Possible alternatives — must-haves need verification' : matches.length ? 'Your apartment results' : 'Find a home that fits your life'}</h2><p className="mt-1 text-sm text-muted-foreground">{matches.length ? `${matches.length} apartment options based on your preferences. ${unconfirmed ? 'Unverified requirements are shown on each card.' : 'Availability and listing details still need confirmation.'}` : noMatches ? 'Your must-haves limit the available listings. Choose an adjustment below or edit your request.' : chat.profileWelcome}</p></>}
          </div>
          <Button variant="outline" size="sm" onClick={() => setEditing(!editing)} aria-expanded={editing}><SlidersHorizontal className="size-4"/>Filters</Button>
        </section>
        <section aria-label="Search preferences summary" className="space-y-2 border-y border-border py-3 text-sm">
          <p><span className="font-semibold">Apartment preferences: </span>{[c.beds !== null ? c.beds === 0 ? 'Studio' : `${c.beds} bedrooms` : '', c.pet === 'any' ? '' : c.pet === 'cats' ? 'Cats allowed' : c.pet === 'dogs' ? 'Dogs allowed' : 'Pets allowed', c.parking ? 'Parking' : '', ...c.amenities].filter(Boolean).join(' · ') || 'No specific requirements'}</p>
          {c.proximity && <div className="flex items-start justify-between gap-3"><p><span className="font-semibold">Nearby places: </span>{destinationRequests(c.proximity).map(r => r.destination).join(' · ')}</p><Button variant="ghost" size="sm" disabled={busy} aria-expanded={editingPlaces} onClick={() => setEditingPlaces(!editingPlaces)}>Edit</Button></div>}
          <p><span className="font-semibold">Budget: </span>{c.budget === null ? 'No maximum' : `${money(c.budget)} / month · ${chat.preferences.budgetConfirmed ? c.budgetBasis === 'rent' ? 'Base rent only' : 'Estimated total monthly cost, including fees' : 'Budget basis needs confirmation'}`}</p>
          {c.budget !== null && c.budgetBasis === 'total' && <p className="text-xs text-muted-foreground">Includes listed recurring fees and utility/insurance estimates. Missing costs remain unconfirmed; totals may increase.</p>}
        </section>
        {latestResult && destinationRequests(c.proximity).filter(request => editingPlaces || (pending === 'none' && unresolvedPlace?.status === 'ambiguous' && unresolvedPlace.destination === request.destination)).map(request => { const index = destinationRequests(c.proximity).findIndex(r => r.destination === request.destination); return <ProximitySearchSummary key={request.destination} request={request} resolution={destinationResolution(proximityResolution, request.destination)} disabled={busy} onChange={rule => updateCriteria({ ...c, proximity: joinDestinations(destinationRequests(c.proximity).map((r, i) => i === index ? rule : r)) })} onRemove={() => updateCriteria({ ...c, proximity: joinDestinations(destinationRequests(c.proximity).filter((_, i) => i !== index)) })} onChoose={place => updateCriteria({ ...c, proximity: joinDestinations(destinationRequests(c.proximity).map((r, i) => i === index ? { ...r, destination: `${place.name} at ${place.address}`, kind: 'specific' } : r)) })} onClarify={value => updateCriteria({ ...c, proximity: joinDestinations(destinationRequests(c.proximity).map((r, i) => i === index ? { ...r, destination: value, kind: 'auto' } : r)) })} onRetry={() => void send('Refresh recommendations using my updated preferences')}/>; })}
        {(chat.error || chat.storageError) && <p role="alert" className="text-sm text-concern">{chat.error || chat.storageError}{chat.error && <Button variant="ghost" size="sm" onClick={chat.retry}><RotateCcw className="size-4"/>Retry</Button>}</p>}
        {editing && <section aria-label="Additional filters" className="space-y-3 border-y border-border py-3"><EssentialFilters disabled={busy} value={{ location: c.location, budget: c.budget, beds: c.beds, pet: c.pet }} onChange={value => updateCriteria({ ...c, ...value, confirmedPetsOnly: value.pet === 'any' ? false : c.confirmedPetsOnly })}/><div className="flex flex-wrap items-end gap-3"><Field label="Budget basis"><Select aria-label="Budget basis" value={c.budgetBasis} onChange={e => { chat.setPreferences({ ...chat.preferences, budgetConfirmed: true }); updateCriteria({ ...c, budgetBasis: e.target.value === 'rent' ? 'rent' : 'total' }); }}><option value="total">Estimated monthly total</option><option value="rent">Base rent only</option></Select></Field><label className="pb-2 text-sm"><input type="checkbox" checked={c.parking} onChange={e => updateCriteria({ ...c, parking: e.target.checked })}/> Parking</label></div></section>}
        <SearchPriorityRow criteria={c} disabled={busy} onChange={updateCriteria}/>
        {noMatches && conflicts.length > 0 && <section aria-label="Search conflicts" className="space-y-2 text-sm"><h3 className="font-semibold">Requirements limiting results</h3><ul className="list-disc space-y-1 pl-5 text-muted-foreground">{conflicts.map(reason => <li key={reason}>{reason}</li>)}</ul></section>}
        {activeTurn?.parts.some(part => part.type === 'dynamic-tool' && part.toolName === 'verify_property') && <AgentActions unitId="solana-804" onConfirm={chat.confirmLocal}/>}
        {informational ? <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{units.filter(unit => answerIds.includes(unit.id)).map(unit => <UnitCard key={unit.id} unit={unit} fromAI fromAISearch={!onClose}/>)}</div> : noMatches ? <section aria-label="No matching listings" className="space-y-3 py-3"><h3 className="font-semibold">Choose which preferences to change</h3>{adjustments.map(a => <label key={a.key} className="flex items-start gap-2 text-sm"><input type="checkbox" checked={picked.includes(a.key)} onChange={e => setPicked(e.target.checked ? [...picked,a.key] : picked.filter(k => k !== a.key))}/><span>{a.label}<span className="block text-xs text-muted-foreground">{a.reason}</span></span></label>)}{adjustments.length > 0 ? <Button size="sm" disabled={!picked.length || busy} onClick={() => updateCriteria(adjustments.filter(a => picked.includes(a.key)).reduce((x,a) => a.apply(x), c))}>Update search</Button> : <p className="text-sm text-muted-foreground">Try changing several requirements using Filters or your priorities.</p>}</section> : matches.length > 0 ? <SearchBuildingCards matches={matches} criteria={c} dedicated={!onClose}/> : null}
      </div>
    </main>
  </div>;
}
