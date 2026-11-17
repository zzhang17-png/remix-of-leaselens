import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { SafeImage } from "@/components/SafeImage";
import { Link } from '@tanstack/react-router';
import { ArrowLeft, ArrowUp, History, ChevronDown, House, RotateCcw, SlidersHorizontal, Heart, Columns2, CalendarPlus, Sparkles, Mic } from 'lucide-react';
import { useWorkspace } from './ApartmentWorkspace';
import { useStore } from '@/lib/store';
import { units } from '@/lib/data';
import { chatRecommendations } from '@/lib/chat-recommendations';
import { preferenceLabels } from '@/lib/apartment-search';
import { moneyOrNA, money } from '@/lib/cost';
import { Button, Field, Input, Select, Pill } from './ui';
import { ApartmentConversation } from './ApartmentConversation';
import { AgentActions } from './DemoToolsProvider';
import { UnitCard } from './UnitCard';
import { BuildingMatchCards } from './BuildingCard';
import { REAL_DATA_ENABLED } from '@/lib/data';

export function DesktopApartmentSearch({ onClose, onVoice }: { onClose?: () => void; onVoice?: () => void }) {
  const { chat } = useWorkspace();
  const { state, toggleSave, isSaved, toggleCompare, planTour } = useStore();
  const [draft, setDraft] = useState('');
  const main = useRef<HTMLElement>(null);
  const [viewMode, setViewMode] = useState<'focus' | 'expandedChat'>('focus');
  const [expandedTurnId, setExpandedTurnId] = useState<string | undefined>();
  const [editing, setEditing] = useState(false);
  const activeTurn = [...chat.messages].reverse().find(message => message.role === 'assistant');
  const activeTurnId = activeTurn?.id;
  const expanded = viewMode === 'expandedChat' && expandedTurnId === activeTurnId;
  const focus = Boolean(activeTurn) && !expanded;
  const busy = chat.status === 'submitted' || chat.status === 'streaming';
  const p = chat.preferences;
  const c = chat.criteria;
  const pending = p.pending;
  const latestResult = activeTurn?.parts.find(part => part.type === 'dynamic-tool' && part.toolName === 'search_apartments' && part.state === 'output-available');
  const answerPart = activeTurn?.parts.find(part => part.type === 'data-apartment-answer');
  const informational = Boolean(answerPart);
  const answerIds = answerPart?.type === 'data-apartment-answer' && typeof answerPart.data === 'object' && answerPart.data !== null && 'unitIds' in answerPart.data && Array.isArray(answerPart.data.unitIds) ? answerPart.data.unitIds : [];
  const answerUnits = units.filter(unit => answerIds.includes(unit.id));
  const matches = latestResult?.type === 'dynamic-tool' && pending === 'none' ? chatRecommendations(latestResult.output, units, state.costAssumptions, state.sunScenarios) : [];
  const complete = (informational || pending === 'none' && Boolean(latestResult)) && !busy;
  const openChat = () => { setExpandedTurnId(activeTurnId); setViewMode('expandedChat'); };
  useLayoutEffect(() => {
    setViewMode('focus');
    if (main.current) main.current.scrollTop = 0;
  }, [activeTurnId]);
  useEffect(() => {
    if (chat.messages.length) return;
    const frame = requestAnimationFrame(() => {
      chat.textarea.current?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [chat.messages.length === 0]);
  const send = async (text: string) => {
    if (!text.trim() || busy) return;
    setDraft(''); setViewMode('focus'); setEditing(false);
    await chat.send(text);
  };
  const refresh = () => { setEditing(false); void send('Refresh recommendations using my updated preferences'); };
  return <div className={`desktop-ai flex flex-col bg-background ${complete ? 'results-mode' : 'conversation-mode'} ${focus ? 'focus-mode' : 'expanded-chat-mode'}`}>
    <header className="flex shrink-0 items-center justify-between gap-4 border-b border-border bg-card px-5 py-3 lg:px-7">
      <div className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-lg bg-primary text-primary-foreground"><House className="size-5" /></span><div><h1 className="text-lg font-semibold">Ask Lease Lens</h1><p className="text-xs text-muted-foreground">Your apartment search, personalized.</p></div></div>
      <div className="flex items-center gap-3"><Pill tone="sage">Local demo</Pill>{onClose ? <Button variant="ghost" size="sm" onClick={onClose}><ArrowLeft className="size-4"/>Back</Button> : <Link to="/profile" className="inline-flex min-h-10 items-center gap-2 text-sm font-medium"><ArrowLeft className="size-4"/>Back to Profile</Link>}</div>
    </header>
    <main ref={main} aria-label="Apartment search content" className="desktop-ai-main min-h-0 flex-1 overflow-y-auto">
    <div className="desktop-ai-layout grid">
      <section aria-label={focus ? 'Focused conversation' : 'AI conversation'} className="flex min-w-0 flex-col">
        <div className="flex shrink-0 items-center justify-between gap-3 bg-background px-5 py-3 lg:px-7"><div className="flex items-center gap-2"><Sparkles className="size-5 text-primary"/><h2 className="font-semibold">AI Assistant</h2></div><Button variant="ghost" size="sm" title="Start a new search" disabled={busy} onClick={() => { setViewMode('focus'); setEditing(false); chat.reset(); }}><RotateCcw className="size-4"/>New search</Button></div>
        <p className="px-5 pb-3 text-xs leading-relaxed text-muted-foreground lg:px-7">AI can make mistakes. Confirm pricing, availability, and lease terms with the property.</p>
        {focus && <div className="flex items-center justify-between gap-2 px-5 pb-2 lg:px-7"><Button variant="ghost" size="sm" onClick={openChat} aria-expanded={false}><History className="size-4"/>Previous Conversation <span className="text-muted-foreground">({chat.messages.filter(message => message.id !== activeTurnId).length})</span><ChevronDown className="size-4"/></Button><Button variant="ghost" size="sm" onClick={openChat}>Expand Chat</Button></div>}
        {expanded && <div className="px-5 pb-2 lg:px-7"><Button variant="ghost" size="sm" onClick={() => setViewMode('focus')}><ChevronDown className="size-4"/>Latest response</Button></div>}
        {!chat.messages.length ? <div aria-label="Conversation history" className="px-5 pb-4 lg:px-7"><div className="space-y-5 py-5"><h2 className="text-2xl font-semibold">Where do you want to live?</h2><p className="text-sm text-muted-foreground">Find a pet-friendly apartment near USC for under $2,500.</p><p className="max-w-xl text-sm leading-relaxed text-muted-foreground">{chat.profileWelcome}</p><div className="grid gap-2">{['Find apartments based on my profile', 'Help me find an apartment in Downtown LA', 'Show my best apartment matches'].map(prompt => <Button key={prompt} variant="outline" className="h-auto justify-between whitespace-normal py-3 text-left" disabled={!chat.ready || busy} onClick={() => void send(prompt)}>{prompt}<ArrowUp className="size-4 rotate-45"/></Button>)}</div></div></div> : <ApartmentConversation messages={chat.messages} busy={busy} ready={chat.ready} pending={pending} focus={focus} send={text => void send(text)}/>}
        {activeTurn?.parts.some(part => part.type === 'dynamic-tool' && part.toolName === 'verify_property') && <div className="px-5 pb-4 lg:px-7"><AgentActions unitId="solana-804" onConfirm={chat.confirmLocal}/></div>}

        <div className="desktop-ai-follow-up"><form onSubmit={e => { e.preventDefault(); void send(draft); }} className="border-t border-border bg-card px-5 py-4 lg:px-7"><div className="flex items-end gap-3 rounded-lg border border-input bg-background p-3"><textarea ref={chat.textarea} aria-label="Apartment search message" value={draft} onChange={e => setDraft(e.target.value)} placeholder="Describe your needs or ask: Show me cheaper options…" rows={2} className="min-w-0 flex-1 resize-none bg-transparent text-sm outline-none" onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send(draft); } }}/><Button type="submit" title="Send message" aria-label="Send message" disabled={busy || !chat.ready || !draft.trim()} className="size-10 rounded-lg px-0"><ArrowUp className="size-5"/></Button></div><p className="mt-2 text-xs text-muted-foreground">Local assistant · No live availability check</p>{(chat.error || chat.storageError) && <p role="alert" className="mt-2 text-xs text-concern">{chat.error || chat.storageError}</p>}{chat.error && <Button variant="outline" size="sm" disabled={busy} onClick={chat.retry}><RotateCcw className="size-4"/>Retry answer</Button>}</form>{onVoice && <div className="px-5 pb-3 lg:px-7"><Button variant="ghost" size="sm" onClick={onVoice}><Mic className="size-4"/>Voice Demo</Button></div>}</div>
      </section>
      <aside aria-label="Personalized search dashboard" className="min-h-0 min-w-0 px-5 py-4 lg:px-6">
        <section className="border-b border-border pb-4"><div className="flex items-center justify-between gap-3"><h2 className="font-semibold">Your Apartment Priorities ✨</h2><Button variant="ghost" size="sm" onClick={() => { setEditing(!editing); openChat(); }} aria-expanded={editing}><SlidersHorizontal className="size-4"/>Edit Preferences</Button></div><div className={complete && focus ? "mt-3 flex flex-wrap items-start gap-3" : "mt-3 space-y-3"}><div><h3 className="mb-1.5 text-xs font-semibold text-muted-foreground">Must-haves</h3><div className="flex flex-wrap gap-1.5">{preferenceLabels({ ...c, sunlight: 'any', priorities: [], lifestyle: [] }).map((label, i) => <Pill key={i} tone="sage">{label}</Pill>)}{!p.budgetConfirmed && c.budget !== null && <Pill tone="muted">Budget type unconfirmed</Pill>}</div></div><div className="grid grid-cols-2 gap-3"><div><h3 className="mb-1.5 text-xs font-semibold text-muted-foreground">Top priorities</h3><Pill tone="sun">{p.topPriority === 'light' ? 'Natural sunlight' : p.topPriority === 'space' ? 'More space' : p.topPriority === 'commute' ? 'Short commute · unverified' : c.sunlight !== 'any' ? `${c.sunlight} light · Profile` : 'Not selected yet'}</Pill></div><div><h3 className="mb-1.5 text-xs font-semibold text-muted-foreground">Flexible preferences</h3><Pill tone="muted">{p.flexible === 'amenities' ? 'Building amenities' : p.flexible === 'size' ? 'Apartment size' : p.flexible === 'commute' ? 'Commute time' : 'Not selected yet'}</Pill></div></div></div>
        <fieldset disabled={busy} aria-label="Essential search preferences" className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Field label="Location"><Input aria-label="Search location" value={c.location} placeholder="Downtown LA" onChange={e => chat.setCriteria({ ...c, location: e.target.value })}/></Field>
          <Field label="Budget"><Input aria-label="Search budget" type="number" min={0} value={c.budget ?? ''} placeholder="No maximum" onChange={e => chat.setCriteria({ ...c, budget: e.target.value ? Number(e.target.value) : null })}/></Field>
          <Field label="Bedrooms"><Select aria-label="Search bedrooms" value={c.beds ?? 'any'} onChange={e => chat.setCriteria({ ...c, beds: e.target.value === 'any' ? null : Number(e.target.value) })}><option value="any">Any</option><option value="0">Studio</option><option value="1">1 bedroom</option><option value="2">2 bedrooms</option><option value="3">3 bedrooms</option></Select></Field>
          <Field label="Pets"><Select aria-label="Search pet preference" value={c.pet} onChange={e => chat.setCriteria({ ...c, pet: e.target.value === 'dogs' ? 'dogs' : e.target.value === 'cats' ? 'cats' : e.target.value === 'pet-friendly' ? 'pet-friendly' : 'any' })}><option value="any">Any policy</option><option value="pet-friendly">Pet-friendly</option><option value="dogs">Dogs</option><option value="cats">Cats</option></Select></Field>
          <Field label="Budget type"><Select aria-label="Search budget type" value={c.budgetBasis} onChange={e => { chat.setCriteria({ ...c, budgetBasis: e.target.value === 'rent' ? 'rent' : 'total' }); chat.setPreferences({ ...p, budgetConfirmed: true }); }}><option value="total">Monthly total</option><option value="rent">Base rent</option></Select></Field>
          <Button onClick={refresh} className="self-end">Update matches</Button>
        </fieldset>
        {editing && <fieldset disabled={busy} className="mt-4 grid grid-cols-2 gap-3"><Field label="Top priority"><Select value={p.topPriority} onChange={e => { const topPriority = e.target.value === 'light' ? 'light' : e.target.value === 'space' ? 'space' : e.target.value === 'commute' ? 'commute' : 'none'; chat.setPreferences({ ...p, topPriority, lightFirst: topPriority === 'light', priorityAnswered: true }); chat.setCriteria({ ...c, sunlight: topPriority === 'light' ? 'bright' : 'any', priorities: topPriority === 'space' ? [...c.priorities.filter(x => x !== 'space' && x !== 'light'), 'space'] : c.priorities.filter(x => x !== 'space' && x !== 'light') }); }}><option value="none">No preference</option><option value="light">Natural sunlight</option><option value="commute">Short commute</option><option value="space">More space</option></Select></Field><Field label="Flexible on"><Select value={p.flexible} onChange={e => { const flexible = e.target.value === 'amenities' ? 'amenities' : e.target.value === 'size' ? 'size' : e.target.value === 'commute' ? 'commute' : 'none'; chat.setPreferences({ ...p, flexible, flexibleAnswered: true, low: flexible === 'amenities' ? ['Gym', 'Pool'] : [] }); }}><option value="none">None</option><option value="amenities">Building amenities</option><option value="size">Apartment size</option><option value="commute">Commute time</option></Select></Field><Button className="self-end" onClick={refresh}>Update matches</Button></fieldset>}</section>
        <div className="my-4 flex items-center justify-between"><h2 className="font-semibold">{informational ? 'Apartments discussed' : 'Your personalized matches'}</h2>{matches.length > 0 && <span className="text-xs text-muted-foreground">{matches.length} demo options</span>}</div>
        {informational ? <div aria-label="Apartments discussed" className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{answerUnits.map(unit => <UnitCard key={unit.id} unit={unit} fromAI fromAISearch={!onClose}/>)}</div> : !matches.length ? <div className="py-8"><House className="mb-4 size-9 text-primary"/><p className="max-w-sm text-sm leading-relaxed text-muted-foreground">{latestResult && pending === 'none' ? 'No apartments match your current requirements. Adjust the location, budget, bedrooms, or pet preference above, then update matches. Your other preferences and conversation will stay intact.' : 'Your personalized apartment matches will appear here as we learn more about your preferences.'}</p>{/USC/.test(c.location) && <p className="mt-4 text-xs text-concern">USC proximity and commute estimates are unavailable. We won’t invent travel times.</p>}</div> : <div className="space-y-3">{REAL_DATA_ENABLED ? <BuildingMatchCards matches={matches}/> : matches.map(m => <article key={m.unit.id} className="ai-result-card rounded-lg border border-border bg-card shadow-card"><div className="ai-result-content grid grid-cols-[120px_minmax(0,1fr)] xl:grid-cols-[145px_minmax(0,1fr)]"><SafeImage src={m.unit.photo} alt={`${m.unit.building} demo interior`} className="h-full min-h-44 w-full object-cover"/><div className="min-w-0 p-3"><div className="flex flex-wrap items-center justify-between gap-1"><h3 className="font-semibold">{m.unit.building}</h3><span className={m.alternativeReasons.length ? 'text-xs font-medium text-concern' : 'text-xs font-medium text-primary'}>{m.score}% est. {m.alternativeReasons.length ? 'alternative fit' : 'match'}</span></div><p className="mt-1 text-xs text-muted-foreground">{m.unit.neighborhood} · {m.unit.beds === 0 ? 'Studio' : `${m.unit.beds} bedrooms`} · {m.unit.sqft ?? 'Size unknown'} sq ft</p><p className="mt-1 text-xs text-muted-foreground">{m.unit.amenities.slice(0,3).join(' · ') || 'Amenities not listed'}</p><p className="mt-2 text-xs text-concern">{m.unit.petPolicy === 'unknown' ? 'Pet policy needs confirmation. ' : ''}{m.unknowns.slice(0,3).join(' · ')}</p><p className="mt-2 text-sm font-semibold">{money(m.cost.monthlyTotal)} <span className="text-xs font-normal text-muted-foreground">est. total/mo</span></p><p className="text-xs text-muted-foreground">{moneyOrNA(m.unit.cost.rent)} base rent · before concessions{m.cost.incomplete ? ' · incomplete' : ''}</p><p className="mt-2 text-xs leading-relaxed">{m.alternativeReasons.length ? `${m.unit.features.slice(0,2).join(' · ')}; ${m.unit.sqft} sq ft to consider.` : m.reasons.slice(0,2).join(' · ')}</p><p className="mt-2 text-xs leading-relaxed text-concern"><span className="font-semibold">{m.alternativeReasons.length ? 'Alternative, not a full match: ' : 'Trade-off: '}</span>{m.alternativeReasons.length ? `${m.alternativeReasons.join('; ')}. ${m.unit.sunlightSummary}.` : m.tradeoffs[0] ?? 'Availability and conditions need verification.'}</p><div className="mt-3 flex items-center gap-1"><Link to="/unit/$unitId" params={{ unitId: m.unit.id }} search={{ fromAI: true, fromAISearch: !onClose }} className="inline-flex min-h-9 flex-1 items-center justify-center rounded-lg bg-primary px-3 text-xs font-medium text-primary-foreground">View Details</Link><Button size="sm" variant={isSaved(m.unit.id) ? 'secondary' : 'ghost'} title={isSaved(m.unit.id) ? 'Saved' : 'Save apartment'} aria-label={`Save ${m.unit.building}`} onClick={() => toggleSave(m.unit.id)} className="size-9 px-0"><Heart className="size-4"/></Button><Button size="sm" variant={state.compare.includes(m.unit.id) ? 'secondary' : 'ghost'} title="Add to comparison" aria-label={`Compare ${m.unit.building}`} onClick={() => toggleCompare(m.unit.id)} className="size-9 px-0"><Columns2 className="size-4"/></Button><Button size="sm" variant="ghost" title="Add unscheduled tour plan" aria-label={`Plan tour for ${m.unit.building}`} disabled={state.tours.some(t => t.unitId === m.unit.id && !t.completed)} onClick={() => planTour(m.unit.id, '', '')} className="size-9 px-0"><CalendarPlus className="size-4"/></Button></div></div></div></article>)}<p className="text-xs leading-relaxed text-muted-foreground">Demo Data · Sunlight uses simulation, not measurements. Destination-specific travel times are unavailable. Tour plans do not book appointments.</p></div>}
      </aside>
    </div>
    </main>
  </div>;
}