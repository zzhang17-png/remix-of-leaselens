import { useRef, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { Link } from '@tanstack/react-router';
import { CalendarPlus, LoaderCircle } from 'lucide-react';
import { units, generateChecklist } from '@/lib/data';
import { DEFAULT_TOUR_ZONE, createTourSchema, mergeCalendarTour, safeCalendarUrl, tourTiming, type CalendarReceipt, type TourReview } from '@/lib/calendar-tour';
import { createCalendarTour } from '@/lib/calendar-tour.functions';
import type { Visit } from '@/lib/mock-tools';
import { useDemoTools } from './DemoToolsProvider';
import { useRenter } from './RenterProvider';
import { Button, Field, Input, Textarea, Pill } from './ui';
import { Dialog } from './Shell';

export function CalendarTourReview({ unitId, record, initialDate = '', initialTime = '11:00', close, onConfirm }: { unitId: string; record?: Visit | undefined; initialDate?: string; initialTime?: string; close: () => void; onConfirm?: ((text: string) => void) | undefined }) {
  const { user } = useRenter(); const tools = useDemoTools(); const create = useServerFn(createCalendarTour); const pending = useRef(false);
  const [requestId] = useState(() => crypto.randomUUID()); const [visitId] = useState(() => record?.id ?? requestId);
  const unit = units.find(u => u.id === unitId);
  const [review, setReview] = useState<TourReview>(() => ({ title: record?.title ?? 'Apartment Tour', apartment: unit ? `${unit.building} ${unit.unit}` : '', address: record?.propertyAddress ?? unit?.buildingAddress ?? '', date: record?.date ?? initialDate, startTime: record?.time || initialTime, endTime: record?.endTime ?? '', timeZone: record?.timeZone ?? DEFAULT_TOUR_ZONE, purpose: record?.type === 'Personal Verification Visit' ? 'Personal property verification visit' : 'Apartment tour and verification', checklist: record?.checklist.length ? record.checklist.map(c => c.question) : generateChecklist(unitId).map(c => c.question), notes: record?.notes ?? '' }));
  const [acknowledgePast, setAcknowledgePast] = useState(false); const [loading, setLoading] = useState(false); const [attempted, setAttempted] = useState(false); const [error, setError] = useState(''); const [receipt, setReceipt] = useState<CalendarReceipt | null>(null);
  const change = (patch: Partial<TourReview>) => { setReview(r => ({ ...r, ...patch })); setAcknowledgePast(false); setError(''); };
  let past = false; let timingError = '';
  if (review.date && review.startTime && review.endTime) { try { past = tourTiming(review).past; } catch (e) { timingError = e instanceof Error ? e.message : 'Invalid date or time zone.'; } }
  const parsed = createTourSchema.safeParse({ requestId, visitId, unitId, review, confirmed: true, acknowledgePast });
  const submit = async () => {
    if (pending.current || attempted || !user || !parsed.success) return;
    pending.current = true; setLoading(true); setAttempted(true); setError('');
    try { const result = await create({ data: parsed.data }); setReceipt(result); tools.setState(s => mergeCalendarTour(s, result)); onConfirm?.('Tour added to the demo Google Calendar and My Tours. The leasing office has not confirmed an appointment.'); }
    catch (e) { setError(e instanceof Error ? e.message : 'Google Calendar creation failed. No success has been confirmed.'); }
    finally { setLoading(false); pending.current = false; }
  };
  const url = safeCalendarUrl(receipt?.google_event_url ?? record?.googleEventUrl);
  return <Dialog title="Schedule a Tour — Google Calendar review" onClose={() => { if (!loading) close(); }}><div className="space-y-4">
    <Pill tone="sage">LeaseLens Demo Calendar · leaselens.demo@gmail.com</Pill>
    {receipt || record?.googleEventId ? <div className="space-y-3"><h3 className="font-semibold">{receipt ? 'Added to Google Calendar' : 'Already added to Google Calendar'}</h3><p className="text-sm">This is a personal tour plan, not a leasing-office appointment confirmation.</p>{url && <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-primary">Open in Google Calendar ↗</a>}<p className="break-all text-xs text-muted-foreground">Google event ID: {receipt?.google_event_id ?? record?.googleEventId}</p><Button variant="outline" onClick={close}>Done</Button></div> : <>
      <fieldset disabled={loading || attempted} className="space-y-3">
        <Field label="Event title"><Input value={review.title} maxLength={200} onChange={e => change({ title: e.target.value })} /></Field>
        <Field label="Apartment name"><Input value={review.apartment} maxLength={200} onChange={e => change({ apartment: e.target.value })} /></Field>
        <Field label="Property address" hint={!unit?.buildingAddress ? 'No confirmed street address is available; enter and review the actual location.' : 'Review this location before adding the event.'}><Input value={review.address} maxLength={400} onChange={e => change({ address: e.target.value })} /></Field>
        <Field label="Date"><Input type="date" value={review.date} onChange={e => change({ date: e.target.value })} /></Field>
        <div className="grid grid-cols-2 gap-3"><Field label="Start time"><Input type="time" value={review.startTime} onChange={e => change({ startTime: e.target.value })} /></Field><Field label="End time"><Input type="time" value={review.endTime} onChange={e => change({ endTime: e.target.value })} /></Field></div>
        <Field label="Time zone"><Input value={review.timeZone} maxLength={100} onChange={e => change({ timeZone: e.target.value })} /></Field>
        <Field label="Tour purpose"><Textarea value={review.purpose} maxLength={1000} onChange={e => change({ purpose: e.target.value })} /></Field>
        <Field label="Verification checklist" hint="One question per line"><Textarea value={review.checklist.join('\n')} onChange={e => change({ checklist: e.target.value.split('\n') })} /></Field>
        <Field label="Optional notes"><Textarea value={review.notes} maxLength={4000} onChange={e => change({ notes: e.target.value })} /></Field>
      </fieldset>
      {timingError && <p role="alert" className="text-sm text-concern">{timingError}</p>}
      {past && <label className="flex items-start gap-2 text-sm text-concern"><input type="checkbox" checked={acknowledgePast} disabled={attempted} onChange={e => setAcknowledgePast(e.target.checked)} />The selected time is in the past. I still want to add this event.</label>}
      <p className="text-xs text-muted-foreground">No leasing-office invitations or attendee notifications will be sent. This creates a personal event only.</p>
      {!user && <Link to="/auth" search={{ mode: 'login' }} className="inline-flex min-h-11 items-center text-primary">Sign in before adding a real Calendar event →</Link>}
      {loading && <p role="status" className="text-sm">Adding the reviewed event to Google Calendar…</p>}{error && <p role="alert" className="text-sm text-concern">{error}</p>}
      <div className="flex flex-wrap gap-2"><Button variant="ghost" disabled={loading} onClick={close}>Cancel</Button><Button className="h-auto min-h-10 max-w-full whitespace-normal py-2" disabled={!user || !parsed.success || loading || attempted} onClick={() => void submit()}>{loading ? <LoaderCircle className="size-4 shrink-0 motion-safe:animate-spin" /> : <CalendarPlus className="size-4 shrink-0" />}Confirm and Add to Google Calendar</Button></div>
    </>}
  </div></Dialog>;
}