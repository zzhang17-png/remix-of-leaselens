import { useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { ArrowUp, LoaderCircle, RotateCcw, Sparkles, X } from 'lucide-react';
import { askPrivacyQuestion } from '@/lib/privacy-questions.functions';
import { privacyFacts, type PrivacyAnswer } from '@/lib/privacy-facts';
import { Button, Textarea } from './ui';

export function PrivacyQuestions() {
  const ask = useServerFn(askPrivacyQuestion);
  const [question, setQuestion] = useState('');
  const [submitted, setSubmitted] = useState('');
  const [answer, setAnswer] = useState<PrivacyAnswer | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const send = async () => {
    if (!question.trim() || busy) return;
    setBusy(true); setAnswer(null); setError(''); setSubmitted(question.trim());
    try {
      const result = await ask({ data: { question: question.trim() } });
      if (result.ok) setAnswer({ answer: result.answer, sources: result.sources });
      else setError(result.error);
    } catch { setError('The privacy assistant could not connect. Your question has not been answered. Try again.'); }
    finally { setBusy(false); }
  };
  return <div className="space-y-3 border-t border-border pt-5">
    <h3 className="flex items-center gap-2 text-sm font-medium"><Sparkles className="size-4 text-primary"/>Privacy questions · AI Assistant</h3>
    <p className="text-xs leading-relaxed text-muted-foreground">{privacyFacts.find(f => f.id === 'privacy-ai')?.text}</p>
    <form className="space-y-3" onSubmit={e => { e.preventDefault(); void send(); }}>
      <Textarea aria-label="Privacy question" maxLength={1200} disabled={busy} value={question} onChange={e => setQuestion(e.target.value)} placeholder="Does clearing chat history also delete my profile?"/>
      <div className="flex flex-wrap items-center gap-2"><Button type="submit" disabled={busy || !question.trim()}>{busy ? <LoaderCircle className="size-4 animate-spin"/> : <ArrowUp className="size-4"/>}{busy ? 'Answering…' : 'Ask privacy question'}</Button>{(answer || error) && <Button type="button" variant="ghost" disabled={busy} onClick={() => { setAnswer(null); setError(''); setQuestion(''); setSubmitted(''); }}><X className="size-4"/>Clear privacy answer</Button>}</div>
    </form>
    {busy && <p role="status" className="text-sm text-muted-foreground">Checking the verified privacy details…</p>}
    {answer && <div role="region" aria-label="Privacy answer" className="space-y-3 border-l-2 border-primary pl-4"><p className="text-xs font-medium text-muted-foreground">{submitted}</p><p className="whitespace-pre-wrap text-sm leading-relaxed">{answer.answer}</p><div className="text-xs text-muted-foreground">Based on: {answer.sources.map((id, i) => <span key={id}>{i > 0 ? ' · ' : ''}<a className="text-primary underline" href={`#privacy-${id}`}>{privacyFacts.find(f => f.id === id)?.title}</a></span>)}</div><p className="text-xs leading-relaxed text-muted-foreground">AI can make mistakes. Check the referenced details; this answer does not perform deletion or confirm external-service policies.</p></div>}
    {error && <div className="space-y-2"><p role="alert" className="text-sm text-concern">{error}</p><Button variant="outline" size="sm" disabled={busy} onClick={() => void send()}><RotateCcw className="size-4"/>Try again</Button></div>}
  </div>;
}