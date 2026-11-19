import { createServerFn } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { replyRequestSchema } from './gmail-replies';

export const checkGmailReplies = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator(input => replyRequestSchema.parse(input))
  .handler(async ({ data, context }) => {
    // Caller supplies a LeaseLens record ID, never an arbitrary Gmail ID.
    const { data: receipt, error } = await context.supabase.from('gmail_send_receipts').select('gmail_message_id,gmail_thread_id,sent_at,status').eq('id', data.receiptId).eq('user_id', context.userId).maybeSingle();
    if (error) throw new Error('The saved communication record could not be loaded.');
    if (!receipt || receipt.status !== 'sent') throw new Error('No sent LeaseLens Gmail record is available for this account.');
    const key = process.env['LOVABLE_API_KEY']; const connection = process.env['GOOGLE_MAIL_API_KEY'];
    const { checkGoogleIdentity } = await import('./google-integration-status');
    const identity = await checkGoogleIdentity('gmail', key, connection);
    if (!identity.connected || !key || !connection) return { replies: [], checkedAt: new Date().toISOString(), error: identity.error ?? 'The named demo Gmail connection is unavailable.', needsReconnect: true };
    const { retrieveSavedThread } = await import('./gmail-replies');
    return retrieveSavedThread(receipt, key, connection);
  });