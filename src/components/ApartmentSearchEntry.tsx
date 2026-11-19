import { History, X } from "lucide-react";
import { useState } from "react";
import { ApartmentSearchBar } from "./ApartmentSearchBar";
import { PropertyAnswerText } from "./PropertyAnswerText";
import { useWorkspace } from "./ApartmentWorkspace";
import { EssentialFilters, essentialsToText, type Essentials } from "./EssentialFilters";
import { Button, Pill } from "./ui";

export function ApartmentSearchEntry() {
  const { open, chat } = useWorkspace();
  const [draft, setDraft] = useState("");
  const [history, setHistory] = useState(false);
  const [filters, setFilters] = useState<Omit<Essentials, 'location'>>({ budget: null, beds: null, pet: "any" });
  const submit = (text: string) => {
    const extra = essentialsToText({ ...filters, location: '' });
    const query = [text.trim(), extra && (text.trim() ? `Also: ${extra}.` : `Find a ${extra}.`)].filter(Boolean).join(" ");
    if (query) open(query);
  };
  return (
    <section aria-label="AI apartment search" className="space-y-3">
      <div className="flex items-center justify-center gap-2.5 pb-2 text-primary" aria-label="LeaseLens">
        <svg aria-hidden="true" viewBox="0 0 48 48" className="size-10 shrink-0" fill="none">
          <circle cx="20" cy="20" r="16" className="fill-secondary" stroke="currentColor" strokeWidth="3" />
          <path d="m32 32 11 11" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
          <path d="m10 20 10-9 10 9M13 18v12h14V18M18 30v-8h5v8" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        </svg>
        <span className="text-2xl font-semibold">LeaseLens</span>
      </div>
      <h1 className="text-2xl font-semibold">Where do you want to live?</h1>
      <ApartmentSearchBar label="Open AI apartment search" value={draft} onChange={setDraft} onSubmit={() => { submit(draft); setDraft(''); }} disabled={!chat.ready} trailing={<Button variant="ghost" size="sm" onClick={() => setHistory(!history)} aria-expanded={history} title="Previous searches"><History className="size-4"/><span>Previous searches</span></Button>}/>
      {history && <section aria-label="Previous searches" className="max-h-80 space-y-3 overflow-y-auto rounded-lg border border-border bg-card p-3"><div className="flex items-center justify-between"><h2 className="text-sm font-semibold">Previous searches</h2><Button variant="ghost" size="sm" onClick={() => setHistory(false)} aria-label="Close previous searches"><X className="size-4"/></Button></div>{chat.messages.length ? <><Button variant="outline" size="sm" onClick={() => { setHistory(false); open(); }}>Reopen current results</Button>{chat.messages.filter(message => message.role === 'user' && !message.parts.some(part => part.type === 'text' && part.text === 'Refresh recommendations using my updated preferences')).map(message => { const query = message.parts.filter(part => part.type === 'text').map(part => part.text).join(' '); return <div key={message.id} className="border-t border-border pt-2"><Button variant="ghost" className="h-auto w-full justify-start whitespace-normal py-2 text-left" onClick={() => { setHistory(false); if (chat.reopenSearch(message.id)) open(); else open(query); }}>{query}</Button></div>; })}<details><summary className="cursor-pointer text-xs text-muted-foreground">Conversation details</summary>{chat.messages.map(message => <div key={message.id} className="mt-3 text-sm"><p className="font-medium">{message.role === 'user' ? 'You' : 'LeaseLens'}</p><PropertyAnswerText text={message.parts.filter(part => part.type === 'text').map(part => part.text).join('\n')}/></div>)}</details></> : <p className="text-sm text-muted-foreground">No previous searches yet.</p>}</section>}
      <EssentialFilters showLocation={false} value={{ ...filters, location: '' }} onChange={({ budget, beds, pet }) => setFilters({ budget, beds, pet })} trailing={<div className="pb-1"><Pill tone="sage">Demo Data</Pill></div>} />
    </section>
  );
}
