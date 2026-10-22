import { useLayoutEffect, useRef } from 'react';
import type { UIMessage } from 'ai';
import { Check, Wallet, House, CircleHelp, Sun, MapPin, Sofa, Dumbbell, Ruler, Car, Sparkles } from 'lucide-react';
import { Button } from './ui';
import type { ConversationPreferences } from '@/lib/conversation-engine';

const options = {
  budget: [
    { label: 'All-inclusive', icon: Wallet, description: 'Rent, utilities, and recurring fees are included.' },
    { label: 'Rent only', icon: House, description: 'My budget is for base rent only.' },
    { label: 'Not sure yet', icon: CircleHelp, description: 'Help me estimate my actual monthly cost.' },
  ],
  priority: [
    { label: 'Natural sunlight', icon: Sun, description: 'A bright apartment with plenty of daylight.' },
    { label: 'Short commute', icon: MapPin, description: 'Spend less time traveling.' },
    { label: 'More space', icon: Sofa, description: 'A larger, comfortable living space.' },
  ],
  flexible: [
    { label: 'Building amenities', icon: Dumbbell, description: 'I don’t need extras like a gym or pool.' },
    { label: 'Apartment size', icon: Ruler, description: 'I’m okay with a smaller apartment.' },
    { label: 'Commute time', icon: Car, description: 'I don’t mind traveling a little farther.' },
  ],
};
type Question = Exclude<ConversationPreferences['pending'], 'none'>;
const textOf = (message: UIMessage) => message.parts.filter(part => part.type === 'text').map(part => part.text).join('\n');
function questionOf(message: UIMessage): Question | undefined {
  const data = message.parts.find(part => part.type === 'data-question');
  if (data?.type === 'data-question' && typeof data.data === 'string' && data.data in options) return data.data as Question;
  // Older saved conversations predate message-bound question metadata.
  const text = textOf(message);
  if (/budget include|budget.*include utilities/.test(text)) return 'budget';
  if (/What's most important to you/.test(text)) return 'priority';
  if (/willing to compromise on/.test(text)) return 'flexible';
  return undefined;
}

export function ApartmentConversation({ messages, busy, ready, pending, followToken, send, focus = false }: {
  messages: UIMessage[]; busy: boolean; ready: boolean; pending: ConversationPreferences['pending'];
  followToken: number; send: (text: string) => void; focus?: boolean;
}) {
  const container = useRef<HTMLDivElement>(null);
  const newest = useRef<HTMLElement>(null);
  const tail = useRef<HTMLDivElement>(null);
  const reviewing = useRef(false);
  const previousToken = useRef(followToken);
  const assistant = [...messages].reverse().find(message => message.role === 'assistant');
  useLayoutEffect(() => {
    if (focus) return;
    if (previousToken.current !== followToken) {
      previousToken.current = followToken;
      reviewing.current = false;
    }
    if (busy) return;
    const history = container.current;
    const reply = newest.current;
    const spacer = tail.current;
    if (!history || !reply || !spacer) return;
    const align = () => {
      spacer.style.height = `${Math.max(0, history.clientHeight - reply.offsetHeight - 24)}px`;
      if (reviewing.current) return;
      history.scrollTo({ top: history.scrollTop + reply.getBoundingClientRect().top - history.getBoundingClientRect().top - 12, behavior: 'instant' });
    };
    const frame = requestAnimationFrame(align);
    const observer = new ResizeObserver(align);
    observer.observe(history); observer.observe(reply);
    return () => { cancelAnimationFrame(frame); observer.disconnect(); };
  }, [assistant?.id, busy, followToken, pending, focus]);

  return <div ref={container} aria-label={focus ? 'Latest AI response' : 'Conversation history'} className={focus ? 'chat-focus px-5 lg:px-7' : 'chat-history min-h-0 flex-1 overflow-y-auto px-5 lg:px-7'}
    onWheel={() => { reviewing.current = true; }} onTouchMove={() => { reviewing.current = true; }}
    onPointerDown={e => { if (e.target === container.current) reviewing.current = true; }}
    onKeyDown={e => { if (['PageUp', 'PageDown', 'Home', 'End', 'ArrowUp', 'ArrowDown'].includes(e.key)) reviewing.current = true; }}>
    <div className="space-y-6 py-3">{messages.map((message, index) => {
      if (focus && message.id !== assistant?.id) return null;
      const text = textOf(message);
      if (message.role === 'user') return <article key={message.id} aria-label="Your message" className="ml-auto w-fit max-w-[88%] rounded-lg bg-secondary px-4 py-3 text-sm leading-relaxed text-secondary-foreground"><p className="whitespace-pre-line">{text}</p></article>;
      const question = questionOf(message);
      const answer = messages.slice(index + 1).find(m => m.role === 'user');
      const answered = answer ? textOf(answer).trim() : '';
      const active = message.id === assistant?.id && !busy && question === pending;
      return <article key={message.id} ref={message.id === assistant?.id ? newest : undefined} aria-label="Lease Lens reply" data-message-id={message.id} className="chat-assistant grid grid-cols-[28px_minmax(0,1fr)] gap-3">
        <span className="grid size-7 place-items-center rounded-full bg-primary text-primary-foreground"><Sparkles className="size-4"/></span>
        <div className="min-w-0"><p className="mb-2 text-xs font-semibold text-muted-foreground">Lease Lens</p><div className="space-y-3">{text.split('\n\n').filter(Boolean).map((paragraph, i) => <p key={i} className="whitespace-pre-line text-sm leading-relaxed">{paragraph}</p>)}</div>
          {question && <div aria-label={active ? 'Answer options' : 'Answered options'} className="chat-answer-options mt-4 grid grid-cols-3 gap-2">{options[question].map(option => <Button key={option.label} variant={answered === option.label ? 'secondary' : 'outline'} aria-pressed={answered === option.label} disabled={!active || !ready} onClick={() => send(option.label)} className="chat-answer-card group h-auto min-h-32 min-w-0 flex-col items-start justify-start whitespace-normal rounded-lg p-3 text-left hover:border-primary disabled:opacity-80"><option.icon className="mb-2 size-5 shrink-0 text-primary"/><span className="text-sm font-semibold">{option.label}</span><span className="mt-1.5 text-xs font-normal leading-relaxed text-muted-foreground">{option.description}</span>{answered === option.label && <Check className="mt-2 size-4 text-primary"/>}</Button>)}</div>}
        </div>
      </article>;
    })}</div>
    {busy && <p role="status" className="py-3 pl-10 text-sm text-muted-foreground">Thinking through your preferences…</p>}
    {!busy && pending === 'none' && <div className="my-4 flex flex-wrap gap-2">{['Show me cheaper apartments.', 'I care more about sunlight.', 'Compare the first two apartments.'].map(text => <Button key={text} variant="outline" size="sm" onClick={() => send(text)} className="h-auto whitespace-normal py-2 text-left">{text}</Button>)}</div>}
    {!focus && <div ref={tail} aria-hidden="true"/>}
  </div>;
}