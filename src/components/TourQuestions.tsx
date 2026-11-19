import { Link } from '@tanstack/react-router';
import { openVerificationQuestions } from '@/lib/cost-verification';
import { useDemoTools } from './DemoToolsProvider';
import { useRenter } from './RenterProvider';
import { usePrivateCosts } from './PrivateCostProvider';
import { PrivateCostChecklist } from './PrivateCostChecklist';

export function TourQuestions({ unitId, editable = false }: { unitId: string; editable?: boolean }) {
  const { state } = useDemoTools();
  const renter = useRenter();
  const costs = usePrivateCosts();
  const questions = openVerificationQuestions(state, unitId);
  if (renter.user) return <details className="border-t border-border pt-3"><summary className="cursor-pointer text-sm font-semibold">Questions to ask on your tour · {costs.notebooks[unitId]?.questions.filter(q => !q.answer).length ?? 0}</summary><div className="mt-3"><PrivateCostChecklist unitId={unitId} editable={editable}/></div></details>;
  return <details className="border-t border-border pt-3">
    <summary className="cursor-pointer text-sm font-semibold">Questions to ask on your tour · {questions.length}</summary>
    <p className="mt-2 text-xs text-muted-foreground">Private renter checklist · Optional, not sent to the property.</p>
    {questions.length ? <ul className="my-3 list-disc space-y-2 pl-5 text-sm">{questions.map(item => <li key={item.id}>{item.text}</li>)}</ul> : <p className="my-3 text-sm text-muted-foreground">No open Verification questions for this unit.</p>}
    <Link to="/verification" search={{ unitId }} className="text-sm text-primary">View Verification</Link>
  </details>;
}