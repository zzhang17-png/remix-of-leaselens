import { createServerFn } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { gmailSendSchema, rawGmail, safeGmailError } from './gmail-send';

export const listGmailReceipts = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { data, error } = await context.supabase.from('gmail_send_receipts').select('*').order('created_at', { ascending: false }).limit(100);
  if (error) throw new Error('Communication history could not load.');
  return data;
});

export const sendGmail = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator(input => gmailSendSchema.parse(input)).handler(async ({ data, context }) => {
    const { units } = await import('./data');
    if (!units.some(u => u.id === data.unitId)) throw new Error('Select a valid apartment before sending.');
    const key = process.env['LOVABLE_API_KEY'];
    const connection = process.env['GOOGLE_MAIL_API_KEY'];
    const { checkGoogleIdentity } = await import('./google-integration-status');
    const identity = await checkGoogleIdentity('gmail', key, connection);
    if (!identity.connected || !key || !connection) throw new Error(identity.error ?? 'The named demo Gmail is unavailable.');
    // Auth has been verified. Receipt writes are privileged so clients cannot forge
    // successes or unlock an already-attempted request. Reads remain owner-scoped.
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const { error: insertError } = await supabaseAdmin.from('gmail_send_receipts').insert({ id: data.requestId, user_id: context.userId, unit_id: data.unitId, recipient: data.to, subject: data.subject, body: data.body });
    if (insertError) {
      if (insertError.code !== '23505') throw new Error('Could not reserve the send action. Nothing was sent.');
      const { data: existing } = await context.supabase.from('gmail_send_receipts').select('*').eq('id', data.requestId).maybeSingle();
      if (existing?.status === 'sent') return existing;
      throw new Error(existing?.error ?? 'This send action has already been attempted. Check communication history; it will not be sent again.');
    }
    const url = 'https://connector-gateway.lovable.dev/google_mail/gmail/v1/users/me/messages';
    const headers = { Authorization: `Bearer ${key}`, 'X-Connection-Api-Key': connection, 'Content-Type': 'application/json' };
    let response: Response;
    try { response = await fetch(`${url}/send`, { method: 'POST', headers, body: JSON.stringify({ raw: rawGmail(data) }), signal: AbortSignal.timeout(30000) }); }
    catch {
      const error = 'Delivery could not be confirmed after a network failure. Check the demo Gmail Sent folder before starting another draft; this action cannot be retried.';
      await supabaseAdmin.from('gmail_send_receipts').update({ status: 'unknown', error }).eq('id', data.requestId);
      throw new Error(error);
    }
    if (!response.ok) {
      const error = `Gmail returned ${response.status}: ${safeGmailError(await response.text(), [key, connection])}`;
      console.error(error);
      await supabaseAdmin.from('gmail_send_receipts').update({ status: response.status >= 500 ? 'unknown' : 'failed', error }).eq('id', data.requestId);
      throw new Error(error);
    }
    let sent: { id?: string; threadId?: string };
    try { sent = await response.json(); } catch { sent = {}; }
    if (!sent.id) {
      const error = 'Gmail accepted the request but returned no receipt. Delivery is unconfirmed; do not resend before checking the demo Sent folder.';
      await supabaseAdmin.from('gmail_send_receipts').update({ status: 'unknown', error }).eq('id', data.requestId);
      throw new Error(error);
    }
    // Only the just-sent LeaseLens message is read, and only its timestamp.
    let sentAt = new Date().toISOString(); let timestampSource = 'Gmail acceptance time';
    try {
      const meta = await fetch(`${url}/${encodeURIComponent(sent.id)}?format=minimal&fields=internalDate`, { headers, signal: AbortSignal.timeout(10000) });
      if (meta.ok) { const m = await meta.json(); const ms = Number(m.internalDate); if (Number.isFinite(ms) && ms > 0) { sentAt = new Date(ms).toISOString(); timestampSource = 'Gmail sent timestamp'; } }
    } catch { /* Acceptance time is real and labeled separately. Never repeat send. */ }
    const { data: receipt, error } = await supabaseAdmin.from('gmail_send_receipts').update({ status: 'sent', gmail_message_id: sent.id, gmail_thread_id: sent.threadId ?? null, sent_at: sentAt, timestamp_source: timestampSource }).eq('id', data.requestId).eq('user_id', context.userId).select('*').single();
    if (error) throw new Error('Gmail sent the email, but the receipt could not be saved. Do not resend; check the demo Sent folder.');
    return receipt;
  });