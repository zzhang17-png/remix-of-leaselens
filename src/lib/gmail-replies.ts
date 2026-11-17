import { Parser } from 'htmlparser2';
import { decode } from 'entities';
import { z } from 'zod';
import { DEMO_FROM, safeGmailError } from './gmail-send';

export type GmailReply = { id: string; sender: string; receivedAt: string | null; subject: string; body: string; bodyNotice: string | null };
export type GmailRepliesResult = { replies: GmailReply[]; checkedAt: string; error: string | null; needsReconnect: boolean };
export const replyRequestSchema = z.object({ receiptId: z.string().uuid() }).strict();
type Part = { mimeType?: string; filename?: string; headers?: { name: string; value: string }[]; body?: { data?: string; attachmentId?: string }; parts?: Part[] };
type Message = { id: string; threadId?: string; internalDate?: string; labelIds?: string[]; payload?: Part };
const header = (part: Part | undefined, key: string) => part?.headers?.find(h => h.name.toLowerCase() === key.toLowerCase())?.value ?? '';
function decodeBody(data: string, part: Part) {
  if (data.length > 2_000_000) throw new Error('Reply body is too large to display safely.');
  const bytes = Uint8Array.from(atob(data.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  const charset = header(part, 'content-type').match(/charset\s*=\s*"?([^;"\s]+)/i)?.[1] ?? 'utf-8';
  try { return new TextDecoder(charset).decode(bytes); } catch { return new TextDecoder().decode(bytes); }
}
export function htmlEmailText(html: string) {
  let text = ''; let ignored = 0;
  const hidden = new Set(['script','style','head','iframe','object','svg']);
  const parser = new Parser({
    onopentag(name) { if (hidden.has(name)) ignored++; if (!ignored && ['br','p','div','tr','li'].includes(name)) text += '\n'; },
    ontext(value) { if (!ignored) text += value; },
    onclosetag(name) { if (hidden.has(name)) ignored = Math.max(0, ignored - 1); if (!ignored && ['p','div','tr','li'].includes(name)) text += '\n'; },
  }, { decodeEntities: true });
  parser.write(html); parser.end();
  return decode(text).replace(/\n[ \t]+/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}
function bodyPart(part: Part | undefined, type: string, depth = 0): Part | undefined {
  if (!part || depth > 20 || part.filename) return;
  if (part.mimeType === type && (part.body?.data || part.body?.attachmentId)) return part;
  for (const child of part.parts ?? []) { const found = bodyPart(child, type, depth + 1); if (found) return found; }
  return undefined;
}
export async function retrieveSavedThread(
  receipt: { gmail_message_id: string | null; gmail_thread_id: string | null; sent_at: string | null },
  gatewayKey: string, connectionKey: string, request: typeof fetch = fetch,
): Promise<GmailRepliesResult> {
  const fail = (error: string, needsReconnect = false): GmailRepliesResult => ({ replies: [], checkedAt: new Date().toISOString(), error, needsReconnect });
  const idPattern = /^[a-zA-Z0-9_-]{1,200}$/;
  const messageId = receipt.gmail_message_id;
  if (!messageId || !idPattern.test(messageId)) return fail('This record has no valid Gmail message receipt. Reply retrieval is unavailable.');
  const base = 'https://connector-gateway.lovable.dev/google_mail/gmail/v1/users/me';
  const headers = { Authorization: `Bearer ${gatewayKey}`, 'X-Connection-Api-Key': connectionKey };
  let status = 0;
  const get = async (path: string) => {
    const res = await request(`${base}/${path}`, { headers, signal: AbortSignal.timeout(20000) });
    if (!res.ok) { status = res.status; throw new Error(`Gmail returned ${res.status}: ${safeGmailError(await res.text(), [gatewayKey, connectionKey])}`); }
    return res.json();
  };
  try {
    let threadId = receipt.gmail_thread_id;
    if (!threadId) { const anchor = await get(`messages/${encodeURIComponent(messageId)}?format=minimal&fields=id,threadId`); if (anchor.id !== messageId) return fail('Gmail returned a different message than the saved receipt.'); threadId = anchor.threadId; }
    if (!threadId || !idPattern.test(threadId)) return fail('The saved Gmail conversation could not be resolved.');
    const thread = await get(`threads/${encodeURIComponent(threadId)}?format=full`);
    if (thread.id !== threadId || !Array.isArray(thread.messages)) return fail('Gmail returned an invalid conversation response.');
    const messages = thread.messages as Message[];
    const anchor = messages.find(m => m.id === messageId);
    if (!anchor || !anchor.labelIds?.includes('SENT')) return fail('The conversation does not contain the LeaseLens-sent message. Nothing will be displayed.');
    const since = Number(anchor.internalDate) || Date.parse(receipt.sent_at ?? '');
    const replies: GmailReply[] = [];
    for (const m of messages) {
      const sender = header(m.payload, 'from');
      const senderAddress = (sender.match(/<([^>]+)>/)?.[1] ?? sender).trim().toLowerCase();
      const timestamp = Number(m.internalDate);
      if (m.id === messageId || m.threadId !== threadId || m.labelIds?.includes('SENT') || m.labelIds?.includes('DRAFT') || senderAddress === DEMO_FROM || (Number.isFinite(since) && timestamp < since)) continue;
      const part = bodyPart(m.payload, 'text/plain') ?? bodyPart(m.payload, 'text/html');
      let body = ''; let bodyNotice: string | null = null;
      if (part) {
        let data = part.body?.data;
        if (!data && part.body?.attachmentId) {
          const attachment = await get(`messages/${encodeURIComponent(m.id)}/attachments/${encodeURIComponent(part.body.attachmentId)}`);
          data = attachment.data;
        }
        if (data) { body = decodeBody(data, part); if (part.mimeType === 'text/html') { body = htmlEmailText(body); bodyNotice = 'Original HTML email displayed as safe text; formatting and images omitted.'; } }
      }
      if (!body) bodyNotice = 'No readable original text body was provided by Gmail. Attachments are not displayed.';
      replies.push({ id: m.id, sender: sender || 'Sender not provided by Gmail', receivedAt: Number.isFinite(timestamp) && timestamp > 0 ? new Date(timestamp).toISOString() : null, subject: header(m.payload, 'subject') || 'Subject not provided by Gmail', body, bodyNotice });
    }
    replies.sort((a,b) => (Date.parse(a.receivedAt ?? '') || 0) - (Date.parse(b.receivedAt ?? '') || 0));
    return { replies, checkedAt: new Date().toISOString(), error: null, needsReconnect: false };
  } catch (error) {
    const message = status ? (error instanceof Error ? error.message : 'Gmail request failed.') : 'Reply retrieval could not complete (network failure or invalid Gmail response). Try again.';
    const reconnect = status === 401 || (status === 403 && /scope|permission|credential/i.test(message));
    return fail(message + (reconnect ? ' Reconnect LeaseLens Demo Gmail in Lovable Connectors and grant Gmail read access.' : status === 404 ? ' The saved Gmail conversation may have been deleted.' : ''), reconnect);
  }
}