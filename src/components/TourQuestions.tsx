import { Link } from '@tanstack/react-router';
import { openVerificationQuestions } from '@/lib/cost-verification';
import { useDemoTools } from './DemoToolsProvider';

export function TourQuestions({ unitId }: { unitId: string }) {
  const { state } = useDemoTools();
  const questions = openVerificationQuestions(state, unitId);
  return <details className="border-t border-border pt-3">
    <summary className="cursor-pointer text-sm font-semibold">Questions to ask on your tour · {questions.length}</summary>
    <p className="mt-2 text-xs text-muted-foreground">Private renter checklist · Optional, not sent to the property.</p>
    {questions.length ? <ul className="my-3 list-disc space-y-2 pl-5 text-sm">{questions.map(item => <li key={item.id}>{item.text}</li>)}</ul> : <p className="my-3 text-sm text-muted-foreground">No open Verification questions for this unit.</p>}
    <Link to="/verification" search={{ unitId }} className="text-sm text-primary">View Verification</Link>
  </details>;
}