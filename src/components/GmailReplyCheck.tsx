import { useRef, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { Mail, LoaderCircle } from 'lucide-react';
import { checkGmailReplies } from '@/lib/gmail-replies.functions';
import type { GmailRepliesResult } from '@/lib/gmail-replies';
import { Button, Pill } from './ui';
import { GmailReplyAnalysis } from './GmailReplyAnalysis';
export function GmailReplyCheck({ receiptId, unitId, sentQuestions }: { receiptId: string; unitId: string; sentQuestions: string[] }) {
  const check = useServerFn(checkGmailReplies); const pending = useRef(false);
  const [loading,setLoading] = useState(false); const [result,setResult] = useState<GmailRepliesResult|null>(null);
  const refresh = async () => {
    if (pending.current) return; pending.current = true; setLoading(true); setResult(null);
    try { setResult(await check({ data: { receiptId } })); }
    catch (e) { setResult({ replies: [], checkedAt: new Date().toISOString(), error: e instanceof Error ? e.message : 'Reply retrieval failed. Try again.', needsReconnect: false }); }
    finally { pending.current = false; setLoading(false); }
  };
  return <div className="space-y-3 pt-3"><Button variant="outline" disabled={loading} onClick={()=>void refresh()}>{loading?<LoaderCircle className="size-4 motion-safe:animate-spin"/>:<Mail className="size-4"/>}Check for Reply</Button>{loading&&<p role="status" className="text-sm text-muted-foreground">Checking this LeaseLens conversation in Gmail…</p>}{result&&<div className="space-y-4" aria-live="polite">{result.error?<div role="alert" className="space-y-2 text-sm text-concern"><p>{result.error}</p>{result.needsReconnect&&<p>Check the link and authorization for LeaseLens Demo Gmail in Lovable Connectors, then try again.</p>}</div>:result.replies.length?result.replies.map(reply=><article key={reply.id} className="space-y-3 border-l-2 border-primary pl-4"><Pill tone="sage">Retrieved from connected Gmail</Pill><dl className="space-y-1 break-words text-sm"><div><dt className="inline font-semibold">Sender: </dt><dd className="inline">{reply.sender}</dd></div><div><dt className="inline font-semibold">Received time: </dt><dd className="inline">{reply.receivedAt?new Date(reply.receivedAt).toLocaleString():'Not provided by Gmail'}</dd></div><div><dt className="inline font-semibold">Subject: </dt><dd className="inline">{reply.subject}</dd></div></dl><h4 className="text-sm font-semibold">Original reply body</h4>{reply.body&&<p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{reply.body}</p>}{reply.bodyNotice&&<p className="text-xs text-muted-foreground">{reply.bodyNotice}</p>}<GmailReplyAnalysis receiptId={receiptId} reply={reply} unitId={unitId} sentQuestions={sentQuestions}/></article>):<p role="status" className="text-sm">No reply received yet.</p>}<p className="text-xs text-muted-foreground">Last checked: {new Date(result.checkedAt).toLocaleString()}</p></div>}</div>;
}