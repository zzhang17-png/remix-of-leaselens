import { z } from 'zod';
import { Temporal } from '@js-temporal/polyfill';
import { addVisit, type MockState } from './mock-tools';
export const DEFAULT_TOUR_ZONE = 'America/Los_Angeles';
export const tourReviewSchema = z.object({
  title: z.string().trim().min(1).max(200), apartment: z.string().trim().min(1).max(200), address: z.string().trim().min(1).max(400),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), startTime: z.string().regex(/^\d{2}:\d{2}$/), endTime: z.string().regex(/^\d{2}:\d{2}$/),
  timeZone: z.string().trim().min(1).max(100).default(DEFAULT_TOUR_ZONE), purpose: z.string().trim().min(1).max(1000), checklist: z.array(z.string().trim().min(1).max(500)).max(50), notes: z.string().max(4000),
}).strict();
export type TourReview = z.infer<typeof tourReviewSchema>;
export function tourTiming(review: TourReview, now = Date.now()) {
  const start = Temporal.ZonedDateTime.from(`${review.date}T${review.startTime}[${review.timeZone}]`, { disambiguation: 'reject' });
  const end = Temporal.ZonedDateTime.from(`${review.date}T${review.endTime}[${review.timeZone}]`, { disambiguation: 'reject' });
  if (Temporal.ZonedDateTime.compare(end, start) <= 0) throw new Error('End time must be later than start time.');
  return { start: start.toString({ timeZoneName: 'never' }), end: end.toString({ timeZoneName: 'never' }), past: start.epochMilliseconds < now };
}
export const createTourSchema = z.object({ requestId: z.string().uuid(), visitId: z.string().min(1).max(100), unitId: z.string().min(1).max(100), review: tourReviewSchema, confirmed: z.literal(true), acknowledgePast: z.boolean() }).strict().superRefine((value, ctx) => {
  try { const timing = tourTiming(value.review); if (timing.past && !value.acknowledgePast) ctx.addIssue({ code: 'custom', message: 'Selected time is in the past. Acknowledge this warning before adding it.' }); }
  catch (e) { ctx.addIssue({ code: 'custom', message: e instanceof Error ? e.message : 'Invalid date, time or time zone.' }); }
});
export function calendarEventPayload(review: TourReview, eventId: string) {
  const timing = tourTiming(review);
  return { id: eventId, summary: review.title, location: review.address,
    description: [`Apartment: ${review.apartment}`, `Tour purpose: ${review.purpose}`, 'Verification checklist:', ...review.checklist.map(q => `• ${q}`), review.notes ? `Notes: ${review.notes}` : '', 'LeaseLens personal tour plan. The leasing office has not confirmed this appointment.'].filter(Boolean).join('\n'),
    start: { dateTime: timing.start, timeZone: review.timeZone }, end: { dateTime: timing.end, timeZone: review.timeZone },
  };
}
export const calendarReceiptSchema = z.object({ id: z.string(), user_id: z.string(), visit_id: z.string(), unit_id: z.string(), review: tourReviewSchema, status: z.enum(['creating', 'created', 'failed', 'unknown']), google_event_id: z.string().nullable(), google_event_url: z.string().nullable(), error: z.string().nullable() });
export type CalendarReceipt = z.infer<typeof calendarReceiptSchema>;
export function safeCalendarUrl(url: string | null | undefined): string | undefined {
  if (!url) return undefined;
  try { const u = new URL(url); if (u.protocol === 'https:' && (u.hostname === 'calendar.google.com' || (u.hostname === 'www.google.com' && u.pathname.startsWith('/calendar/')))) return u.href; } catch { /* Reject unexpected URLs. */ }
  return undefined;
}
export function mergeCalendarTour(state: MockState, receipt: CalendarReceipt): MockState {
  if (receipt.status !== 'created' || !receipt.google_event_id) return state;
  const old = state.visits.find(v => v.id === receipt.visit_id); const r = receipt.review;
  return addVisit(state, { ...old, id: receipt.visit_id, unitId: receipt.unit_id, date: r.date, time: r.startTime, endTime: r.endTime, title: r.title, notes: r.notes, type: 'Personal Apartment Tour',
    checklist: old?.checklist.length ? old.checklist : r.checklist.map((question, i) => ({ id: `${receipt.visit_id}-${i}`, topic: 'Personal verification', question, status: 'To check' as const, answer: '' })),
    googleEventId: receipt.google_event_id, googleEventUrl: safeCalendarUrl(receipt.google_event_url), calendarOwnerId: receipt.user_id, timeZone: r.timeZone, propertyAddress: r.address,
  });
}