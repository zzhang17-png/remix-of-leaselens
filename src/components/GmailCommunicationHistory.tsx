import { useEffect, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { listGmailReceipts } from '@/lib/gmail-send.functions';
import type { GmailReceipt } from '@/lib/gmail-send';
import { units } from '@/lib/data';
import { useRenter } from './RenterProvider';
import { Button, Pill } from './ui';
import { GmailReplyCheck } from './GmailReplyCheck';
import { inquiryChecklist as sentQuestions } from '@/lib/tour-proposal';
export function GmailCommunicationHistory() {
  const { user } = useRenter(); const load = useServerFn(listGmailReceipts);
  const [records,setRecords]=useState<GmailReceipt[]>([]);const [error,setError]=useState('');const [loading,setLoading]=useState(false);
  const refresh=async()=>{setLoading(true);setError('');try{setRecords(await load());}catch(e){setError(e instanceof Error?e.message:'Could not load sent history.');}finally{setLoading(false);}};
  useEffect(()=>{setRecords([]);if(user)void refresh();const receive=()=>{if(user)void refresh();};window.addEventListener('lease-gmail-history',receive);return()=>window.removeEventListener('lease-gmail-history',receive);},[user?.id]);
  return <section className="space-y-4 border-y border-border py-5" aria-label="Real Gmail communication history"><div className="flex items-center justify-between gap-2"><h2 className="font-semibold">Gmail communication history</h2>{user&&<Button variant="ghost" disabled={loading} onClick={()=>void refresh()}>Refresh</Button>}</div>{!user?<p className="text-sm text-muted-foreground">Sign in to see your real Gmail send history.</p>:<>{loading&&<p role="status" className="text-sm">Loading sent history…</p>}{error&&<p role="alert" className="text-sm text-concern">{error}</p>}{!loading&&!error&&!records.length&&<p className="text-sm text-muted-foreground">No real Gmail actions yet.</p>}{records.map(r=><article key={r.id} className="space-y-2 border-b border-border py-4"><Pill tone={r.status==='sent'?'sage':'muted'}>{r.status==='sent'?'Sent through Gmail':r.status==='unknown'?'Delivery unconfirmed':r.status==='sending'?'Sending / pending confirmation':'Failed'}</Pill><h3 className="font-semibold">{r.subject}</h3><p className="text-xs text-muted-foreground">{units.find(u=>u.id===r.unit_id)?.building} · To: {r.recipient}</p>{r.sent_at&&<p className="text-xs">{r.timestamp_source}: {new Date(r.sent_at).toLocaleString()}</p>}{r.error&&<p role="alert" className="text-sm text-concern">{r.error}</p>}<details><summary className="cursor-pointer text-sm text-primary">Reviewed message & Gmail receipt</summary><p className="mt-3 whitespace-pre-wrap text-sm">{r.body}</p><p className="mt-3 break-all text-xs text-muted-foreground">Gmail message ID: {r.gmail_message_id??'Not returned'}<br/>Gmail thread ID: {r.gmail_thread_id??'Not returned'}</p></details>{r.status==='sent'&&r.gmail_message_id&&<GmailReplyCheck receiptId={r.id} unitId={r.unit_id} sentQuestions={sentQuestions(r.body)}/>}</article>)}</>}</section>;
}