import { Fragment } from 'react';

function inline(text: string) {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) => part.startsWith('**') && part.endsWith('**') ? <strong key={i}>{part.slice(2, -2)}</strong> : <Fragment key={i}>{part}</Fragment>);
}

/** A safe formatting vocabulary for deterministic answers; never renders raw HTML. */
export function PropertyAnswerText({ text }: { text: string }) {
  return <div className="space-y-3 text-sm leading-relaxed">{text.split('\n\n').filter(Boolean).map((block, i) => <div key={i} className="space-y-2">{block.split('\n').map((line, j) => line.startsWith('- ') ? <div key={j} className="flex items-start gap-2"><span aria-hidden="true">•</span><span className="min-w-0">{inline(line.slice(2))}</span></div> : <p key={j}>{inline(line)}</p>)}</div>)}</div>;
}