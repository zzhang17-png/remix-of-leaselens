import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { ArrowLeft, RotateCcw, SlidersHorizontal, X } from 'lucide-react';
import { LeaseLensLogo } from './LeaseLensLogo';
import { useWorkspace } from './ApartmentWorkspace';
import { useStore } from '@/lib/store';
import { units } from '@/lib/data';
import { chatRecommendations } from '@/lib/chat-recommendations';
import { mustHaveGaps, requiredCriteria, removePreference } from '@/lib/search-priorities';
import { Button, Field, Select, Pill } from './ui';
import { ApartmentConversation } from './ApartmentConversation';
import { AgentActions } from './DemoToolsProvider';
import { UnitCard } from './UnitCard';
import { EssentialFilters } from './EssentialFilters';
import { zeroMatchAdjustments } from '@/lib/preference-status';
import type { SearchCriteria } from '@/lib/apartment-search';
import { ApartmentSearchBar } from './ApartmentSearchBar';
import { SearchPrioritiesPanel } from './SearchPrioritiesPanel';
import { groupUnitsByBuilding } from '@/lib/real-data/grouping';
const SearchMap = lazy(() => import('./GoogleApartmentMap').then(m => ({ default: m.GoogleApartmentMap })));
import { SearchBuildingCards } from './SearchBuildingCards';
import { PropertyAnswerText } from './PropertyAnswerText';
import { ProximitySearchSummary } from './ProximitySearchSummary';
import { destinationRequests, destinationResolution, joinDestinations } from '@/lib/multi-proximity';
import { proximityResolutionSchema } from '@/lib/search-proximity';
import { latestSearchRequest } from '@/lib/search-request';

export function DesktopApartmentSearch({ onClose }: { onClose?: () => void; onVoice?: () => void }) {
  const { chat } = useWorkspace();
  const { state } = useStore();
  const [draft, setDraft] = useState('');
  const main = useRef<HTMLElement>(null);
  const [view, setView] = useState<'results' | 'map' | 'priorities'>('results');
  const [selectedMapId, setSelectedMapId] = useState<string | null>(null);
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
  const matches = latestResult?.type === 'dynamic-tool' ? chatRecommendations(latestResult.output, units, state.costAssumptions, state.sunScenarios) : [];
  useEffect(() => { setDraft(submitted); }, [submitted]);
  useLayoutEffect(() => { if (main.current) main.current.scrollTop = 0; }, [activeTurn?.id]);
  const send = async (text: string) => { if (!text.trim() || busy) return; await chat.send(text); };
  const updateCriteria = (next: SearchCriteria) => { chat.setCriteria(next); setRefreshQueued(true); };
  useEffect(() => { if (!refreshQueued || busy) return; setRefreshQueued(false); setPicked([]); void chat.send('Refresh recommendations using my updated preferences'); }, [refreshQueued, busy, chat.send]);
  const unresolvedPlace = [proximityResolution, ...(proximityResolution?.additional ?? [])].find(r => r && ['ambiguous', 'not_found', 'failed'].includes(r.status));
  const noMatches = Boolean(latestResult) && !informational && !busy && (matches.length === 0 || matches.every(m => m.alternativeReasons.length > 0));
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
        <nav aria-label="Search views" className="flex gap-2 border-b border-border pb-2">{(['results', 'map', 'priorities'] as const).map(tab => <Button key={tab} variant={view === tab ? 'secondary' : 'ghost'} aria-pressed={view === tab} onClick={() => { setView(tab); if (tab === 'map') setSelectedMapId(null); }}>{tab === 'results' ? 'Results' : tab === 'map' ? 'Map' : 'Priorities'}</Button>)}</nav>
        <section aria-label="Results summary" className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            {busy ? <p role="status" className="text-sm text-muted-foreground">Updating your search…</p> : informational ? <PropertyAnswerText text={text}/> : pending !== 'none' ? <ApartmentConversation messages={chat.messages} busy={busy} ready={chat.ready} pending={pending} focus send={value => void send(value)}/> : <><h2 className="text-lg font-semibold">{noMatches ? 'No matching listings' : unverifiedDistance ? `Possible alternatives — distance to ${destination} unverified` : unconfirmed ? 'Possible alternatives — must-haves need verification' : matches.length ? 'Your apartment results' : 'Find a home that fits your life'}</h2><p className="mt-1 text-sm text-muted-foreground">{matches.length ? `${matches.length} apartment options based on your preferences. ${unconfirmed ? 'Unverified requirements are shown on each card.' : 'Availability and listing details still need confirmation.'}` : noMatches ? 'Your must-haves limit the available listings. Choose an adjustment below or edit your request.' : chat.profileWelcome}</p></>}
          </div>
          <Button variant="outline" size="sm" onClick={() => setEditing(!editing)} aria-expanded={editing}><SlidersHorizontal className="size-4"/>Filters</Button>
        </section>
        <section aria-label="Search preferences summary" className="space-y-3 border-y border-border py-3 text-sm">
          <EssentialFilters disabled={busy} value={{ location: c.location, budget: c.budget, beds: c.beds, pet: c.pet }} onChange={value => updateCriteria({ ...c, ...value, confirmedPetsOnly: false })}/>
          <div className="flex flex-wrap items-end gap-3"><Field label="Budget type"><Select aria-label="Budget type" value={chat.preferences.budgetConfirmed ? c.budgetBasis : 'unconfirmed'} onChange={e => { if (e.target.value === 'unconfirmed') return; chat.setPreferences({ ...chat.preferences, budgetConfirmed: true, pending: 'none' }); updateCriteria({ ...c, budgetBasis: e.target.value === 'rent' ? 'rent' : 'total' }); }}><option value="unconfirmed">Choose what your budget includes</option><option value="rent">Base rent only</option><option value="total">Estimated total monthly cost</option></Select></Field>{destinationRequests(c.proximity).map((request, index) => <div key={request.destination} className="flex items-center gap-1"><Button variant="outline" size="sm" disabled={busy} aria-expanded={editingPlaces} onClick={() => setEditingPlaces(!editingPlaces)} className="h-auto whitespace-normal text-left">Near {request.destination} · Edit</Button><Button variant="ghost" size="sm" disabled={busy} aria-label={`Remove nearby ${request.destination}`} title={`Remove nearby ${request.destination}`} onClick={() => updateCriteria(removePreference(c, index === 0 ? 'proximity' : `destination:${request.destination}`))}><X className="size-4"/></Button></div>)}</div>
          {c.proximity && <p>Nearby places: {destinationRequests(c.proximity).map(r => r.destination).join(' · ')}</p>}
          {c.budget !== null && chat.preferences.budgetConfirmed && c.budgetBasis === 'total' && <p className="text-xs text-muted-foreground">Includes listed recurring fees and utility/insurance estimates. Missing costs remain unconfirmed; totals may increase.</p>}
          {unresolvedPlace && <p role="status" className="text-xs text-muted-foreground">{unresolvedPlace.destination} distance unavailable. Housing results are unchanged.</p>}
        </section>
        {destinationRequests(c.proximity).filter(() => editingPlaces).map(request => { const index = destinationRequests(c.proximity).findIndex(r => r.destination === request.destination); return <ProximitySearchSummary key={request.destination} request={request} resolution={destinationResolution(proximityResolution, request.destination)} disabled={busy} onChange={rule => updateCriteria({ ...c, proximity: joinDestinations(destinationRequests(c.proximity).map((r, i) => i === index ? rule : r)) })} onRemove={() => updateCriteria({ ...c, proximity: joinDestinations(destinationRequests(c.proximity).filter((_, i) => i !== index)) })} onChoose={place => updateCriteria({ ...c, proximity: joinDestinations(destinationRequests(c.proximity).map((r, i) => i === index ? { ...r, destination: `${place.name} at ${place.address}`, kind: 'specific' } : r)) })} onClarify={value => updateCriteria({ ...c, proximity: joinDestinations(destinationRequests(c.proximity).map((r, i) => i === index ? { ...r, destination: value, kind: 'auto' } : r)) })} onRetry={() => void send('Refresh recommendations using my updated preferences')}/>; })}
        {(chat.error || chat.storageError) && <p role="alert" className="text-sm text-concern">{chat.error || chat.storageError}{chat.error && <Button variant="ghost" size="sm" onClick={chat.retry}><RotateCcw className="size-4"/>Retry</Button>}</p>}
        {editing && <section aria-label="Additional filters" className="space-y-3 border-y border-border py-3"><label className="text-sm"><input type="checkbox" checked={c.parking} onChange={e => updateCriteria({ ...c, parking: e.target.checked })}/> Parking</label><Button variant="ghost" size="sm" onClick={() => setView('priorities')}>Edit all preferences</Button></section>}
        {view === 'priorities' && <SearchPrioritiesPanel criteria={c} disabled={busy} onApply={next => { updateCriteria(next); setView('results'); }}/>}
        {noMatches && conflicts.length > 0 && <section aria-label="Search conflicts" className="space-y-2 text-sm"><h3 className="font-semibold">Requirements limiting results</h3><ul className="list-disc space-y-1 pl-5 text-muted-foreground">{conflicts.map(reason => <li key={reason}>{reason}</li>)}</ul></section>}
        {activeTurn?.parts.some(part => part.type === 'dynamic-tool' && part.toolName === 'verify_property') && <AgentActions unitId="solana-804" onConfirm={chat.confirmLocal}/>}
        {view === 'results' && (informational ? <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{units.filter(unit => answerIds.includes(unit.id)).map(unit => <UnitCard key={unit.id} unit={unit} fromAI fromAISearch={!onClose}/>)}</div> : noMatches ? <section aria-label="No matching listings" className="space-y-3 py-3"><h3 className="font-semibold">Choose which preferences to change</h3>{adjustments.map(a => <label key={a.key} className="flex items-start gap-2 text-sm"><input type="checkbox" checked={picked.includes(a.key)} onChange={e => setPicked(e.target.checked ? [...picked,a.key] : picked.filter(k => k !== a.key))}/><span>{a.label}<span className="block text-xs text-muted-foreground">{a.reason}</span></span></label>)}{adjustments.length > 0 ? <Button size="sm" disabled={!picked.length || busy} onClick={() => updateCriteria(adjustments.filter(a => picked.includes(a.key)).reduce((x,a) => a.apply(x), c))}>Update search</Button> : <p className="text-sm text-muted-foreground">Try changing several requirements using Filters or your priorities.</p>}</section> : null)}
        {view === 'results' && !informational && matches.length > 0 && <><h3 className="font-semibold">{noMatches ? 'Closest alternatives' : 'Apartment listings'}</h3><SearchBuildingCards matches={matches} criteria={c} dedicated={!onClose}/></>}
        {view === 'map' && <Suspense fallback={<p role="status">Loading apartment map…</p>}><SearchMap groups={groupUnitsByBuilding(matches.map(m => m.unit))} selectedId={selectedMapId} onSelect={setSelectedMapId}/></Suspense>}
      </div>
    </main>
  </div>;
}
