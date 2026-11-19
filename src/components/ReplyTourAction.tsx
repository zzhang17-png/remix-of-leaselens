import { useState } from 'react';
import { CalendarPlus } from 'lucide-react';
import type { GmailReply } from '@/lib/gmail-replies';
import { detectTourProposal } from '@/lib/tour-proposal';
import { CalendarTourReview } from './CalendarTourReview';
import { Button, Pill } from './ui';
export function ReplyTourAction({ unitId, reply, questions }: { unitId: string; reply: GmailReply; questions: string[] }) {
  const [open, setOpen] = useState(false); const proposal = detectTourProposal(reply.body, reply.receivedAt);
  return <div className="space-y-3 border-t border-border pt-3">
    {proposal && <div className="space-y-1 text-sm"><Pill tone="muted">Detected from property email</Pill><p>{proposal.date || 'Full date not provided'} · {proposal.startTime || 'Start time not provided'}{proposal.endTime ? `–${proposal.endTime}` : ''}</p><blockquote className="whitespace-pre-wrap break-words border-l border-border pl-3">“{proposal.source}”</blockquote></div>}
    <Button className="h-auto min-h-10 whitespace-normal py-2" onClick={() => setOpen(true)}><CalendarPlus className="size-4 shrink-0"/>Review and Schedule Tour</Button>
    {open && <CalendarTourReview unitId={unitId} close={() => setOpen(false)} proposal={proposal} replyBody={reply.body} unansweredQuestions={questions}/>} 
  </div>;
}