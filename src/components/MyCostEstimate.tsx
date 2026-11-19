import { Link } from '@tanstack/react-router';
import { emptyNotebook, privateCostEstimate } from '@/lib/private-cost';
import { money } from '@/lib/cost';
import type { Unit } from '@/lib/types';
import { usePrivateCosts } from './PrivateCostProvider';
import { useRenter } from './RenterProvider';
import { Button, Pill } from './ui';

export function MyCostEstimate({ unit, parkingOn, petOn }: { unit: Unit; parkingOn: boolean; petOn: boolean }) {
  const renter = useRenter(); const costs = usePrivateCosts(); const notebook = costs.notebooks[unit.id] ?? emptyNotebook;
  const result = privateCostEstimate(unit.cost, notebook, parkingOn, petOn);
  return <section className="space-y-3 border-y border-border py-4" aria-label="My cost estimate"><h3 className="font-semibold">My cost estimate</h3>
    {!renter.user ? <p className="text-sm text-muted-foreground"><Link to="/auth" search={{ mode: 'login' }} className="text-primary">Sign in</Link> for your private estimate. Public listing figures remain available above.</p> : !costs.ready ? <><p role="status" className="text-sm">{costs.error || 'Loading your private estimate…'}</p>{costs.error ? <Button onClick={() => void costs.refresh()}>Retry</Button> : null}</> : <>
      <Pill tone="sage">Private to your account</Pill>
      <div className="grid gap-4 sm:grid-cols-2"><div><p className="text-xs text-muted-foreground">Monthly cost</p><p className="mt-1 text-xl font-semibold tnum">{result.monthly.some(row => row.value !== null) ? money(result.cost.monthlyTotal) : 'Needs confirmation'}</p><p className="text-xs text-muted-foreground">{result.monthlyIncomplete ? 'Known monthly costs · partial subtotal' : 'Monthly total'}</p></div><div><p className="text-xs text-muted-foreground">Due at move-in</p><p className="mt-1 text-xl font-semibold tnum">{result.monthly.some(row => row.value !== null) || result.upfront.some(row => row.value !== null) ? money(result.moveInKnown) : 'Needs confirmation'}</p><p className="text-xs text-muted-foreground">{result.moveInIncomplete ? 'Known move-in subtotal · Needs confirmation' : 'Move-in total'}</p></div></div>
      <p className="text-xs text-muted-foreground">Refundable deposits due at move-in: {result.upfront[0]?.value === null && !result.confirmed.some(q => q.key === 'refundableDeposit') ? 'Needs confirmation' : money(result.refundableDue)}. Quoted fees may change.</p>
      {result.confirmed.length ? <ul className="space-y-2 text-sm">{result.confirmed.map(q => <li key={q.id}>{q.text}<br/><span className="tnum">{money(q.answer.amount)} · {q.answer.frequency}</span><span className="block text-xs text-muted-foreground">From your tour · {q.answer.quoteDate}{q.answer.conditions ? ` · ${q.answer.conditions}` : ''}</span></li>)}</ul> : <p className="text-sm text-muted-foreground">Public figures only — no confirmed personal quotes for this unit.</p>}
      <Link to="/verification" search={{ unitId: unit.id }} className="inline-block text-sm text-primary">Edit private cost answers in Verification</Link>
    </>}
  </section>;
}