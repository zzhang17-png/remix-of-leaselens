import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { Pencil, Trash2, Sparkles } from 'lucide-react';
import { emptyNotebook, extractDemoFees, feeAnswerSchema, mergeCostQuestions, SAMPLE_TOUR_NOTES, type CostQuestion, type FeeAnswer, type FeeSuggestion } from '@/lib/private-cost';
import { money } from '@/lib/cost';
import { usePrivateCosts } from './PrivateCostProvider';
import { useRenter } from './RenterProvider';
import { Button, Field, Input, Select, Textarea, Pill } from './ui';

export function FeeAnswerEditor({ initial, suggestion, existing, save, cancel }: { initial?: FeeAnswer | null; suggestion?: FeeSuggestion; existing?: FeeAnswer | null | undefined; save: (answer: FeeAnswer) => Promise<boolean>; cancel: () => void }) {
  const [amount, setAmount] = useState(initial ? String(initial.amount) : suggestion?.amount === null || suggestion?.amount === undefined ? '' : String(suggestion.amount));
  const [frequency, setFrequency] = useState(initial?.frequency ?? suggestion?.frequency ?? '');
  const [due, setDue] = useState(initial ? String(initial.dueAtMoveIn) : '');
  const [refundable, setRefundable] = useState(initial?.refundable === null || initial?.refundable === undefined ? '' : String(initial.refundable));
  const [date, setDate] = useState(initial?.quoteDate ?? '');
  const [conditions, setConditions] = useState(initial?.conditions ?? suggestion?.conditions ?? '');
  const [quote, setQuote] = useState(initial?.quote ?? suggestion?.quote ?? '');
  const [error, setError] = useState(''); const [saving, setSaving] = useState(false);
  const isDeposit = suggestion?.key.includes('Deposit') || /deposit/i.test(quote);
  const confirm = async () => {
    if (/depends|screening|subject to|up to|may|estimated/i.test(conditions)) { setError('This quote is conditional. Leave it open until the exact fee is confirmed, then update the conditions.'); return; }
    if (isDeposit && frequency !== 'one-time') { setError('Confirm deposits as one-time charges.'); return; }
    if (!amount.trim() || !frequency || !due || (isDeposit && !refundable)) { setError('Enter the amount, payment frequency, move-in timing and deposit refundability.'); return; }
    const parsed = feeAnswerSchema.safeParse({ amount: Number(amount), frequency, dueAtMoveIn: due === 'true', refundable: refundable ? refundable === 'true' : null, quoteDate: date, conditions, quote });
    if (!parsed.success) { setError('Enter a non-negative amount and the quote date.'); return; }
    setSaving(true); const ok = await save(parsed.data); setSaving(false); if (ok) cancel();
  };
  return <div className="space-y-3 border-l-2 border-border pl-3" aria-label="Fee answer editor">
    {suggestion?.warning ? <p className="text-sm text-concern">{suggestion.warning}</p> : null}
    {existing && (!initial || Number(amount) !== existing.amount || frequency !== existing.frequency) ? <p className="text-sm text-concern">Existing confirmed quote: {money(existing.amount)} · {existing.frequency}. Suggested quote: {amount ? money(Number(amount)) : 'Needs confirmation'} · {frequency || 'frequency unknown'}. Confirming replaces the existing quote; Cancel keeps it.</p> : null}
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label="Fee amount ($)"><Input type="number" min="0" step="0.01" value={amount} onChange={e => setAmount(e.target.value)} /></Field>
      <Field label="Payment frequency"><Select value={frequency} onChange={e => setFrequency(e.target.value)}><option value="">Needs confirmation</option><option value="monthly">Monthly</option><option value="one-time">One-time</option></Select></Field>
      <Field label="Due at move-in"><Select value={due} onChange={e => setDue(e.target.value)}><option value="">Needs confirmation</option><option value="true">Yes</option><option value="false">No</option></Select></Field>
      <Field label="Refundable"><Select value={refundable} onChange={e => setRefundable(e.target.value)}><option value="">Not applicable / Needs confirmation</option><option value="true">Yes</option><option value="false">No</option></Select></Field>
      <Field label="Quote date"><Input type="date" value={date} onChange={e => setDate(e.target.value)} /></Field>
    </div>
    <Field label="Conditions"><Textarea value={conditions} onChange={e => setConditions(e.target.value)} /></Field>
    <Field label="Original quote"><Textarea value={quote} onChange={e => setQuote(e.target.value)} /></Field>
    {error ? <p role="alert" className="text-sm text-concern">{error}</p> : null}
    <div className="flex flex-wrap gap-2"><Button disabled={saving} onClick={() => void confirm()}>Confirm fee</Button><Button variant="ghost" onClick={cancel}>Cancel</Button></div>
  </div>;
}

function QuestionRow({ question, unitId, editable }: { question: CostQuestion; unitId: string; editable: boolean }) {
  const costs = usePrivateCosts(); const [editing, setEditing] = useState(false);
  return <li className="space-y-3 border-t border-border py-3">
    <div className="flex items-start justify-between gap-2"><p className="text-sm font-medium">{question.text}</p>{editable ? <Button variant="ghost" aria-label={`Remove question: ${question.text}`} disabled={costs.busy} onClick={() => void costs.update(unitId, n => ({ ...n, questions: n.questions.filter(q => q.id !== question.id) }))}><Trash2 className="size-4" /></Button> : null}</div>
    {question.answer ? <div className="text-sm"><p className="tnum">{money(question.answer.amount)} · {question.answer.frequency} · {question.answer.dueAtMoveIn ? 'Due at move-in' : 'Not due at move-in'}{question.answer.refundable !== null ? ` · ${question.answer.refundable ? 'Refundable' : 'Non-refundable'}` : ''}</p><p className="mt-1 text-xs text-muted-foreground">From your tour · {question.answer.quoteDate} · Quoted fees may change.</p>{question.answer.conditions ? <p className="mt-1">{question.answer.conditions}</p> : null}{question.answer.quote ? <blockquote className="mt-1 text-muted-foreground">“{question.answer.quote}”</blockquote> : null}</div> : <Pill tone="concern">Needs confirmation</Pill>}
    {editable && !editing ? <div className="flex flex-wrap gap-2"><Button size="sm" variant="outline" disabled={costs.busy || !question.key} onClick={() => setEditing(true)}><Pencil className="size-4" />{question.answer ? 'Edit answer' : 'Add answer'}</Button>{question.answer ? <Button size="sm" variant="ghost" disabled={costs.busy} onClick={() => void costs.update(unitId, n => ({ ...n, questions: n.questions.map(q => q.id === question.id ? { ...q, answer: null } : q) }))}>Remove answer</Button> : null}</div> : null}
    {editing ? <FeeAnswerEditor initial={question.answer} suggestion={{ key: question.key ?? 'requiredFees', text: question.text, amount: null, frequency: null, quote: question.text, conditions: '', warning: '' }} cancel={() => setEditing(false)} save={answer => costs.update(unitId, n => ({ ...n, questions: n.questions.map(q => q.id === question.id ? { ...q, answer } : q) }))} /> : null}
  </li>;
}

function NotesExtractor({ unitId }: { unitId: string }) {
  const costs = usePrivateCosts(); const notebook = costs.notebooks[unitId] ?? emptyNotebook;
  const [notes, setNotes] = useState(notebook.notes); const [suggestions, setSuggestions] = useState<FeeSuggestion[] | null>(null); const [active, setActive] = useState<number | null>(null);
  const extract = async () => { if (await costs.update(unitId, n => ({ ...n, notes }))) { setSuggestions(extractDemoFees(notes)); setActive(null); } };
  return <details className="border-t border-border pt-3"><summary className="cursor-pointer text-sm font-semibold">Extract fees from my notes</summary><div className="mt-3 space-y-3">
    <Pill tone="muted">Demo extraction · Review every suggestion</Pill>
    <Field label="Tour notes"><Textarea value={notes} maxLength={20000} onChange={e => setNotes(e.target.value)} /></Field>
    <div className="flex flex-wrap gap-2"><Button variant="outline" onClick={() => setNotes(SAMPLE_TOUR_NOTES)}>Use sample notes</Button><Button disabled={costs.busy || !notes.trim()} onClick={() => void extract()}><Sparkles className="size-4" />Extract fees</Button><Button variant="ghost" disabled={costs.busy} onClick={() => void costs.update(unitId, n => ({ ...n, notes }))}>Save notes</Button></div>
    <p className="text-xs text-muted-foreground">Demo suggestions only. Nothing changes your estimate until you confirm the details.</p>
    {suggestions?.length === 0 ? <p className="text-sm text-muted-foreground">No supported fees found. Add answers directly; missing details stay unknown.</p> : null}
    {suggestions?.map((s, index) => { const existing = notebook.questions.find(q => q.key === s.key)?.answer; return <div key={`${s.key}-${index}`} className="space-y-2 border-t border-border pt-3"><p className="text-sm font-semibold">{s.text}</p><p className="text-sm">{s.amount === null ? 'Needs confirmation' : money(s.amount)} · {s.frequency ?? 'frequency needs confirmation'}</p><blockquote className="text-sm text-muted-foreground">“{s.quote}”</blockquote>{s.warning ? <p className="text-sm text-concern">{s.warning}</p> : null}
      {active === index ? <FeeAnswerEditor suggestion={s} existing={existing} cancel={() => setActive(null)} save={answer => costs.update(unitId, n => { const found = n.questions.find(q => q.key === s.key); const question: CostQuestion = { id: found?.id ?? `cost-${s.key}`, key: s.key, text: found?.text ?? s.text, answer }; return { ...mergeCostQuestions(n, [question]), questions: [...n.questions.filter(q => q.key !== s.key), question] }; })} /> : <div className="flex gap-2"><Button size="sm" variant="outline" onClick={() => setActive(index)}>Review suggestion</Button><Button size="sm" variant="ghost" onClick={() => { setSuggestions(current => current?.filter((_, i) => i !== index) ?? []); setActive(null); }}>Dismiss</Button></div>}
    </div>; })}
  </div></details>;
}

export function PrivateCostChecklist({ unitId, editable = true }: { unitId: string; editable?: boolean }) {
  const renter = useRenter(); const costs = usePrivateCosts(); const notebook = costs.notebooks[unitId] ?? emptyNotebook;
  if (!renter.user) return <p className="text-sm text-muted-foreground"><Link to="/auth" search={{ mode: 'login' }} className="text-primary">Sign in</Link> to save private tour answers and cost estimates.</p>;
  if (!costs.ready) return <div><p role="status" className="text-sm">{costs.error || 'Loading your private cost questions…'}</p>{costs.error ? <Button variant="outline" onClick={() => void costs.refresh()}>Retry</Button> : null}</div>;
  return <div className="space-y-3"><p className="text-xs text-muted-foreground">Private to your account · {notebook.questions.filter(q => !q.answer).length} open questions · Optional during booking</p>{costs.error ? <p role="alert" className="text-sm text-concern">{costs.error}</p> : null}<ul>{notebook.questions.map(q => <QuestionRow key={q.id} question={q} unitId={unitId} editable={editable} />)}</ul>{!notebook.questions.length ? <p className="text-sm text-muted-foreground">No private cost questions yet. Add missing costs from this unit’s True Cost section.</p> : null}{editable ? <NotesExtractor key={unitId} unitId={unitId} /> : null}</div>;
}