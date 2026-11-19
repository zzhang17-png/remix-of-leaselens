import { useEffect, useRef, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { FileCheck, LoaderCircle, Pencil, Save } from 'lucide-react';
import type { GmailReply } from '@/lib/gmail-replies';
import { analyzeGmailReply } from '@/lib/gmail-analysis.functions';
import { confirmedLocalSummary, recommendedReplyStep, replySourceLabel, validateSavedAnalysis, type ReplyAnalysis } from '@/lib/gmail-analysis';
import { useRenter } from './RenterProvider';
import { Button, Pill, Textarea } from './ui';
import { ReplyTourAction } from './ReplyTourAction';

export function GmailReplyAnalysis({ receiptId, reply, unitId, sentQuestions }: { receiptId: string; reply: GmailReply; unitId: string; sentQuestions: string[] }) {
  const { user } = useRenter(); const analyze = useServerFn(analyzeGmailReply); const pending = useRef(false);
  const [analysis, setAnalysis] = useState<ReplyAnalysis | null>(null); const [loading, setLoading] = useState(false);
  const [error, setError] = useState(''); const [editing, setEditing] = useState(false); const [confirming, setConfirming] = useState(false); const [saved, setSaved] = useState(false);
  const storageKey = user ? `lease-gmail-summary:${user.id}:${receiptId}:${reply.id}` : null;
  useEffect(() => {
    setAnalysis(null); setSaved(false); setConfirming(false); setEditing(false); setError('');
    if (!storageKey) return;
    try { const stored = localStorage.getItem(storageKey); if (stored) { setAnalysis(validateSavedAnalysis(JSON.parse(stored), reply.body)); setSaved(true); } } catch { /* Invalid or stale evidence is never displayed. */ }
  }, [storageKey, reply.body]);
  const run = async () => {
    if (pending.current || !user) return; pending.current = true; setLoading(true); setError('');
    try { const result = await analyze({ data: { receiptId, replyId: reply.id, consent: true } });
      if (result.reply.body !== reply.body) throw new Error('The Gmail reply changed. Check for Reply again before summarizing.');
      setAnalysis(result.analysis); setSaved(false); setConfirming(false);
    } catch (e) { setError(e instanceof Error ? e.message : 'Live AI analysis failed. No simulated summary was substituted.'); }
    finally { pending.current = false; setLoading(false); }
  };
  const save = () => {
    if (!storageKey || !analysis) return;
    try { localStorage.setItem(storageKey, JSON.stringify(confirmedLocalSummary(analysis, reply.body, confirming))); setSaved(true); setConfirming(false); }
    catch { setError('The summary could not be saved in this browser. No apartment record was changed.'); }
  };
  const change = (next: ReplyAnalysis) => { setAnalysis(next); setSaved(false); setConfirming(false); };
  const sourceLabel = replySourceLabel(reply.body);
  const detailList = (category: 'confirmed' | 'fees') => {
    const rows = analysis?.details.filter(d => d.category === category && d.confidence === 'high') ?? [];
    return rows.length ? <ul className="space-y-3">{rows.map(d => <li key={`${d.sentenceId}:${d.topic}:${d.category}`} className="space-y-1 text-sm">
      <div className="flex flex-wrap items-center gap-2"><strong>{d.topic}</strong><Pill tone="sage">{sourceLabel}</Pill></div>
      {d.claim && d.claim !== d.evidence && <p className="whitespace-pre-wrap break-words">{d.claim}</p>}
      <blockquote className="whitespace-pre-wrap break-words border-l border-border pl-3">“{d.evidence}”</blockquote>
      {editing && analysis && <div className="flex flex-wrap gap-2"><Button size="sm" variant="outline" onClick={() => change({ ...analysis, details: analysis.details.map(row => row.sentenceId === d.sentenceId ? { ...row, confidence: 'uncertain' } : row) })}>Keep unverified</Button><Button size="sm" variant="ghost" onClick={() => change({ ...analysis, details: analysis.details.filter(row => row.sentenceId !== d.sentenceId), unanswered: analysis.questions })}>Remove extraction</Button></div>}
    </li>)}</ul> : <p className="text-sm text-muted-foreground">{category === 'fees' ? 'No fees or conditions confidently extracted. Missing amounts remain unverified.' : 'No information confidently extracted.'}</p>;
  };
  return <section className="space-y-3 border-t border-border pt-4" aria-label="Grounded real reply analysis">
    {!analysis && <><p className="text-xs text-muted-foreground">Live AI will receive this reply text and your sent questions. Listing data and unrelated mail are excluded.</p><Button variant="outline" disabled={loading || !reply.body || !user} onClick={() => void run()}>{loading ? <LoaderCircle className="size-4 motion-safe:animate-spin" /> : <FileCheck className="size-4" />}Analyze real reply with AI</Button></>}
    {loading && <p role="status" className="text-sm">Analyzing the original reply…</p>}{error && <p role="alert" className="text-sm text-concern">{error}</p>}
    {analysis && <div className="space-y-5">
      <div><h4 className="font-semibold">{analysis.method === 'fallback' ? 'Rule-based fallback — extracted directly from the reply' : 'AI-generated summary'}</h4><p className="text-xs text-muted-foreground">{analysis.method === 'fallback' ? analysis.fallbackReason : 'Live AI sentence selection · rule-based evidence checks and next-step guidance.'} {sourceLabel}.</p></div>
      <section className="space-y-2"><h5 className="font-semibold">{sourceLabel.startsWith('Demo') ? '1. Demo-provided information' : '1. Confirmed information'}</h5>{detailList('confirmed')}</section>
      <section className="space-y-2"><h5 className="font-semibold">2. Unanswered or unverified information</h5>{analysis.details.filter(d => d.confidence === 'uncertain').map(d => <div key={`${d.sentenceId}:${d.topic}:${d.category}`} className="space-y-1 text-sm"><strong>{d.topic} · Unverified</strong><p className="text-xs text-muted-foreground">{sourceLabel}</p><blockquote className="whitespace-pre-wrap break-words border-l border-border pl-3">“{d.evidence}”</blockquote></div>)}{analysis.unanswered.length ? <ul className="space-y-2">{analysis.unanswered.map((q, i) => <li key={i} className="text-sm"><strong>Unanswered: </strong>{q}<p className="text-xs text-muted-foreground">No sufficient explicit supporting sentence was identified in this reply.</p></li>)}</ul> : <p className="text-sm text-muted-foreground">{analysis.questions.length ? 'No unanswered questions identified; review the original reply to confirm.' : 'No explicit questions could be identified in the sent email; question coverage remains unverified.'}</p>}{editing && <Button size="sm" variant="outline" onClick={() => change({ ...analysis, unanswered: analysis.questions })}>Mark all sent questions Unanswered</Button>}</section>
      <section className="space-y-2"><h5 className="font-semibold">3. New fees or conditions</h5><p className="text-xs text-muted-foreground">Stated in this reply only; whether these are new or already included is unverified.</p>{detailList('fees')}</section>
      <section className="space-y-2"><h5 className="font-semibold">4. Recommended next step</h5><p className="text-sm">{recommendedReplyStep(analysis)}</p><p className="text-xs text-muted-foreground">Rule-based recommendation, not a property fact. No email or booking is initiated.</p></section>
      {editing && <label className="block space-y-2 text-sm"><span className="font-semibold">Your correction · unverified user note</span><Textarea maxLength={4000} value={analysis.correction} onChange={e => change({ ...analysis, correction: e.target.value })} /></label>}
      {!editing && analysis.correction && <p className="whitespace-pre-wrap break-words text-sm"><strong>User-corrected note · unverified: </strong>{analysis.correction}</p>}
      <div className="flex flex-wrap gap-2"><Button variant="outline" disabled={loading} onClick={() => void run()}><FileCheck className="size-4" />Regenerate summary</Button><Button variant="outline" onClick={() => { setEditing(!editing); setConfirming(false); }}><Pencil className="size-4" />{editing ? 'Done correcting' : 'Correct summary'}</Button><Button variant="outline" disabled={saved || editing} onClick={() => setConfirming(true)}><Save className="size-4" />{saved ? 'Saved in this browser' : 'Review saving'}</Button></div>
      {confirming && <div className="space-y-3 border-l-2 border-primary pl-3"><p className="text-sm">Save this reviewed summary in this browser? {sourceLabel}. Uncertain details stay unverified. No apartment record will be updated.</p><div className="flex flex-wrap gap-2"><Button onClick={save}>Confirm and save summary</Button><Button variant="ghost" onClick={() => setConfirming(false)}>Cancel</Button></div></div>}
    </div>}
    <ReplyTourAction unitId={unitId} reply={reply} questions={analysis?.unanswered ?? sentQuestions}/>
  </section>;
}