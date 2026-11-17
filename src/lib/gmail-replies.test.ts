import { describe, it, expect, vi } from 'vitest';
import { retrieveSavedThread, replyRequestSchema, htmlEmailText } from './gmail-replies';
const encode = (text: string) => Buffer.from(text).toString('base64url');
const receipt = { gmail_message_id: 'sent-1', gmail_thread_id: 'thread-1', sent_at: '2026-11-17T23:00:00Z' };
const anchor = { id: 'sent-1', threadId: 'thread-1', internalDate: '1794956400000', labelIds: ['SENT'] };
const incoming = { id: 'reply-1', threadId: 'thread-1', internalDate: '1794956460000', labelIds: ['INBOX'], payload: { mimeType: 'multipart/alternative', headers: [{ name: 'From', value: 'Sining <Siningn2s4@gmail.com>' }, { name: 'Subject', value: 'Re: Apartment inquiry' }], parts: [{ mimeType: 'text/plain', body: { data: encode('Please confirm a tour. Thank you — Sining') } }] } };
const threadResponse = (messages: unknown[]) => new Response(JSON.stringify({ id: 'thread-1', messages }));
describe('LeaseLens-only Gmail replies', () => {
  it('accepts only a receipt ID, never caller-supplied Gmail IDs', () => { expect(replyRequestSchema.safeParse({ receiptId: 'd3e79d54-9675-4ae7-8087-f626dbb72184', threadId: 'unrelated' }).success).toBe(false); });
  it('requests only the saved thread and returns original sender, received time, subject and body', async () => {
    const fetcher = vi.fn().mockResolvedValue(threadResponse([anchor,incoming]));
    const result = await retrieveSavedThread(receipt, 'gateway', 'connection', fetcher);
    expect(fetcher).toHaveBeenCalledTimes(1); expect(fetcher.mock.calls[0]?.[0]).toBe('https://connector-gateway.lovable.dev/google_mail/gmail/v1/users/me/threads/thread-1?format=full');
    expect(result.error).toBeNull(); expect(result.replies[0]).toMatchObject({ sender: 'Sining <Siningn2s4@gmail.com>', subject: 'Re: Apartment inquiry', body: 'Please confirm a tour. Thank you — Sining', receivedAt: new Date(1794956460000).toISOString() });
  });
  it('returns no replies for sent-only conversation', async () => { const result = await retrieveSavedThread(receipt,'a','b',vi.fn().mockResolvedValue(threadResponse([anchor]))); expect(result.replies).toEqual([]); expect(result.error).toBeNull(); });
  it('excludes unrelated threads, older messages, drafts and outgoing messages', async () => {
    const result = await retrieveSavedThread(receipt,'a','b',vi.fn().mockResolvedValue(threadResponse([anchor,incoming,{...incoming,id:'other',threadId:'other-thread'}, {...incoming,id:'old',internalDate:'1794956300000'}, {...incoming,id:'draft',labelIds:['DRAFT']}, {...incoming,id:'sent',labelIds:['SENT'] }])));
    expect(result.replies.map(r=>r.id)).toEqual(['reply-1']);
  });
  it('rejects a conversation without the original LeaseLens-sent message', async () => { const result = await retrieveSavedThread(receipt,'a','b',vi.fn().mockResolvedValue(threadResponse([incoming]))); expect(result.replies).toEqual([]); expect(result.error).toContain('does not contain'); });
  it('resolves a missing thread ID only from the saved message ID', async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(new Response(JSON.stringify({id:'sent-1',threadId:'thread-1'}))).mockResolvedValueOnce(threadResponse([anchor,incoming]));
    const result = await retrieveSavedThread({...receipt,gmail_thread_id:null},'a','b',fetcher); expect(result.replies).toHaveLength(1); expect(fetcher.mock.calls[0]?.[0]).toContain('/messages/sent-1?format=minimal&fields=id,threadId');
  });
  it('renders HTML-only original email as safe text without executing scripts or loading images', async () => {
    const msg = {...incoming,payload:{...incoming.payload,parts:[{mimeType:'text/html',body:{data:encode('<p>Hello &amp; welcome</p><script>steal()</script><img src="https://unrelated.example/tracker"><p>Tour at noon</p>')}}]}};
    const result = await retrieveSavedThread(receipt,'a','b',vi.fn().mockResolvedValue(threadResponse([anchor,msg]))); expect(result.replies[0]?.body).toBe('Hello & welcome\n\nTour at noon'); expect(result.replies[0]?.bodyNotice).toContain('safe text'); expect(htmlEmailText('<style>evil</style><p>Real text</p>')).toBe('Real text');
  });
  it('fetches only a text-body attachment belonging to an already-validated reply', async () => {
    const msg={...incoming,payload:{...incoming.payload,parts:[{mimeType:'text/plain',body:{attachmentId:'body-1'}}]}};
    const fetcher=vi.fn().mockResolvedValueOnce(threadResponse([anchor,msg])).mockResolvedValueOnce(new Response(JSON.stringify({data:encode('Original large reply')})));
    const result=await retrieveSavedThread(receipt,'a','b',fetcher);expect(result.replies[0]?.body).toBe('Original large reply');expect(fetcher.mock.calls[1]?.[0]).toContain('/messages/reply-1/attachments/body-1');
  });
  it('reports real permission failures without mock fallback or exposed keys', async () => {
    const fetcher=vi.fn().mockResolvedValue(new Response(JSON.stringify({error:{message:'insufficient authentication scopes secret-key'}}),{status:403}));
    const result=await retrieveSavedThread(receipt,'secret-key','b',fetcher);expect(result.needsReconnect).toBe(true);expect(result.error).toContain('403: insufficient authentication scopes');expect(result.error).not.toContain('secret-key');expect(result.replies).toEqual([]);
  });
  it('reports network failures rather than no-reply success', async () => { const result=await retrieveSavedThread(receipt,'a','b',vi.fn().mockRejectedValue(new Error('network')));expect(result.error).toContain('network failure');expect(result.replies).toEqual([]); });
});