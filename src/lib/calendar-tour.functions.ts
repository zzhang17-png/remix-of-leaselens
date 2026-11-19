import { createServerFn } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { calendarEventPayload, calendarReceiptSchema, createTourSchema, safeCalendarUrl } from './calendar-tour';
import { safeGmailError } from './gmail-send';
export const listCalendarTours = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { data, error } = await context.supabase.from('calendar_tour_receipts').select('*').eq('user_id', context.userId).order('created_at', { ascending: false }).limit(200);
  if (error) throw new Error('Google Calendar tour history could not load.');
  return (data ?? []).map(r => calendarReceiptSchema.parse(r));
});
export const createCalendarTour = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(input => createTourSchema.parse(input)).handler(async ({ data, context }) => {
  const { units } = await import('./data');
  if (!units.some(u => u.id === data.unitId)) throw new Error('Select a valid apartment.');
  const key = process.env['LOVABLE_API_KEY']; const connection = process.env['GOOGLE_CALENDAR_API_KEY'];
  const { checkGoogleIdentity } = await import('./google-integration-status');
  const identity = await checkGoogleIdentity('calendar', key, connection);
  if (!identity.connected || !key || !connection) throw new Error(identity.error ?? 'LeaseLens Demo Calendar is unavailable. Nothing was added.');
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const { error: reserved } = await supabaseAdmin.from('calendar_tour_receipts').insert({ id: data.requestId, user_id: context.userId, visit_id: data.visitId, unit_id: data.unitId, review: data.review });
  if (reserved) {
    if (reserved.code !== '23505') throw new Error('Could not reserve this Calendar action. No event was created.');
    const { data: existing } = await context.supabase.from('calendar_tour_receipts').select('*').eq('user_id', context.userId).eq('visit_id', data.visitId).maybeSingle();
    if (existing?.status === 'created') return calendarReceiptSchema.parse(existing);
    throw new Error(existing?.error ?? 'This tour creation has already been attempted. Check the demo Calendar before starting another tour; it will not be repeated.');
  }
  const eventId = `ll${data.requestId.replace(/-/g, '')}`;
  const fail = async (message: string, status: 'failed' | 'unknown') => {
    await supabaseAdmin.from('calendar_tour_receipts').update({ status, error: message, google_event_id: eventId }).eq('id', data.requestId).eq('user_id', context.userId);
    throw new Error(message);
  };
  let response: Response;
  try {
    response = await fetch('https://connector-gateway.lovable.dev/google_calendar/calendar/v3/calendars/primary/events?sendUpdates=none', { method: 'POST', headers: { Authorization: `Bearer ${key}`, 'X-Connection-Api-Key': connection, 'Content-Type': 'application/json' }, body: JSON.stringify(calendarEventPayload(data.review, eventId)), signal: AbortSignal.timeout(30000) });
  } catch { return fail('Calendar creation could not be confirmed after a network failure. Check the demo Calendar; do not create another copy.', 'unknown'); }
  if (!response.ok) {
    const message = `Google Calendar returned ${response.status}: ${safeGmailError(await response.text(), [key, connection])}`;
    console.error(message); return fail(message, response.status >= 500 || response.status === 409 ? 'unknown' : 'failed');
  }
  let event: { id?: string; htmlLink?: string; status?: string };
  try { event = await response.json(); } catch { return fail('Google accepted the request but returned no readable event receipt. Check the demo Calendar; do not repeat creation.', 'unknown'); }
  if (event.id !== eventId || event.status === 'cancelled') return fail('Google returned no matching active event receipt. Creation is unconfirmed; check the demo Calendar.', 'unknown');
  const { data: receipt, error } = await supabaseAdmin.from('calendar_tour_receipts').update({ status: 'created', google_event_id: event.id, google_event_url: safeCalendarUrl(event.htmlLink) ?? null, error: null }).eq('id', data.requestId).eq('user_id', context.userId).select('*').single();
  if (error) throw new Error('Google created the event, but LeaseLens could not save the receipt. Do not repeat creation; check the demo Calendar.');
  return calendarReceiptSchema.parse(receipt);
});