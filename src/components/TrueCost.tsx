import { useState } from "react";
import { defaultAssumptions, money } from "@/lib/cost";
import { useStore } from "@/lib/store";
import type { CostAssumptions, Unit } from "@/lib/types";
import { Button, Field, Input, Pill, Toggle } from "./ui";
import { Link } from "@tanstack/react-router";
import { useDemoTools } from "./DemoToolsProvider";
import { addCostQuestions, costPresentation } from "@/lib/cost-verification";
import { useRenter } from './RenterProvider';
import { usePrivateCosts } from './PrivateCostProvider';
import { mergeCostQuestions, missingCostQuestions } from '@/lib/private-cost';
import { MyCostEstimate } from './MyCostEstimate';

const OVERRIDE_FIELDS = [
  { key: "rent", label: "Base rent" },
  { key: "requiredFees", label: "Required monthly fees" },
  { key: "utilities", label: "Estimated utilities" },
  { key: "insurance", label: "Renters insurance" },
  { key: "parking", label: "Parking rent" },
  { key: "petRent", label: "Pet rent" },
] as const;

export function TrueCost({ unit }: { unit: Unit }) {
  const { state, setAssumptions } = useStore();
  const tools = useDemoTools();
  const renter = useRenter();
  const privateCosts = usePrivateCosts();
  const a: CostAssumptions = state.costAssumptions[unit.id] ?? defaultAssumptions;
  const presentation = costPresentation(unit.cost, a);
  const { cost, monthly: rows } = presentation;
  const displayRows = [
    rows.find(row => row.label === 'Base rent'),
    rows.find(row => row.label === 'Required monthly fees'),
    { label: 'Parking', value: a.parkingOn ? cost.parking : null, excluded: !a.parkingOn, unknown: a.parkingOn && rows.some(row => row.label === 'Parking rent' && row.value === null) },
    { label: 'Pet rent', value: a.petOn ? cost.petRent : null, excluded: !a.petOn, unknown: a.petOn && rows.some(row => row.label === 'Pet rent' && row.value === null) },
    rows.find(row => row.label === 'Utilities'),
    rows.find(row => row.label === 'Insurance'),
  ].filter(row => row !== undefined);
  const [editing, setEditing] = useState(false);
  const [savedQuestions, setSavedQuestions] = useState(false);

  const set = (patch: Partial<CostAssumptions>) => setAssumptions(unit.id, { ...a, ...patch });
  const setOverride = (key: (typeof OVERRIDE_FIELDS)[number]["key"], value: string) => {
    const next = { ...a.overrides };
    if (value === "") delete next[key];
    else next[key] = Number(value);
    set({ overrides: next });
  };

  return (
    <section className="space-y-4">
      <div className="surface space-y-3 p-4">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
          <h3 className="min-w-0 font-semibold">Rent &amp; move-in costs</h3>
          <div className="flex flex-wrap gap-1.5">
            {cost.edited ? <Pill tone="concern">Edited values</Pill> : null}
            {cost.incomplete ? <Pill tone="concern">Incomplete estimate</Pill> : null}
          </div>
        </div>

        <div className="flex flex-wrap gap-4">
          <Toggle label="Include parking" checked={a.parkingOn} onChange={(v) => set({ parkingOn: v })} />
          <Toggle label="Include a pet" checked={a.petOn} onChange={(v) => set({ petOn: v })} />
        </div>

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Stat label="Monthly total before concessions" value={money(cost.monthlyTotal)} emphasis />
          <Stat label="Lease-average monthly cost" value={money(cost.leaseAverage, true)} note={cost.leaseMonths === 0 ? 'Lease term needs confirmation' : ''} emphasis />
          <Stat label="Monthly payment after credits end" value={money(cost.afterCredits)} note={cost.totalCredits > 0 ? 'Credits apply to rent only' : 'No credits'} />
          <Stat label="Move-in amount" value={money(cost.moveInTotal)}
            note={`${money(cost.moveInRefundable)} refundable · ${money(cost.moveInNonRefundable)} nonrefundable · Excludes first month's rent`} />
        </div>
        <div className="overflow-hidden rounded-xl border border-border">
          <table className="w-full text-sm">
            <tbody>
              {displayRows.map((r) => (
                <tr key={r.label} className="border-b border-border last:border-0">
                  <td className="px-3 py-2">{r.label === 'Utilities' ? 'Estimated utilities' : r.label === 'Insurance' ? 'Renters insurance' : r.label}</td>
                  <td className="px-3 py-2 text-right tnum">
                    {'excluded' in r && r.excluded ? (
                      <span className="text-muted-foreground">Not included</span>
                    ) : (
                      <>{money(r.value ?? 0)}{r.value === null || ('unknown' in r && r.unknown) ? <span aria-label="Needs confirmation">*</span> : null}</>
                    )}
                  </td>
                </tr>
              ))}
              <tr className="bg-secondary/60 font-semibold">
                <td className="px-3 py-2">Regular monthly total</td>
                <td className="px-3 py-2 text-right tnum">{money(cost.monthlyTotal)}</td>
              </tr>
            </tbody>
          </table>
        </div>
        {cost.incomplete ? <p role="note" className="rounded-lg bg-concern/10 px-3 py-2 text-sm text-concern">
          {cost.unknowns.join(', ')}: Needs confirmation. $0* represents an unpublished amount, not a confirmed zero charge. These totals include known amounts only, so this estimate is incomplete; move-in deposits also need confirmation when unlisted.
        </p> : null}
        {!a.petOn && (unit.cost.petRent === 'unknown') ? <p className="text-sm text-muted-foreground">Pet rent for this unit is not published — “Needs confirmation.”</p> : null}
        {presentation.questions.length > 0 ? <div className="flex flex-wrap items-center gap-3 text-sm">
          <span className="text-concern">{presentation.questions.length} {presentation.questions.length === 1 ? "cost" : "costs"} to confirm</span>
          <Button size="sm" variant="outline" disabled={privateCosts.busy || Boolean(renter.user && !privateCosts.ready)} onClick={async () => {
            if (renter.user) {
              const ok = await privateCosts.update(unit.id, n => mergeCostQuestions(n, missingCostQuestions(unit.cost, a.parkingOn, a.petOn)));
              if (ok) setSavedQuestions(true);
            } else {
              tools.setState(current => addCostQuestions(current, unit.id, presentation.questions));
              setSavedQuestions(true);
            }
          }}>Add all to Verification</Button>
          {savedQuestions ? <Link to="/verification" search={{ unitId: unit.id }} className="text-primary">View Verification</Link> : null}
          {savedQuestions ? <span role="status" className="text-xs text-muted-foreground">Questions saved; duplicates skipped.</span> : null}
        </div> : null}
        {privateCosts.error ? <p role="alert" className="text-sm text-concern">{privateCosts.error}</p> : null}
      </div>

      <MyCostEstimate unit={unit} parkingOn={a.parkingOn} petOn={a.petOn} />

      {presentation.varies ? <div className="surface p-4">
        <h3 className="font-semibold">Monthly payment timeline</h3>
        <p className="text-sm text-muted-foreground">{cost.leaseMonths}-month lease · Includes {rows.filter(row => row.value !== null).map(row => row.label.toLowerCase()).join(", ")}; excludes upfront charges and unconfirmed amounts. Credits apply to rent only.</p>
        <ol className="mt-3 grid gap-2 sm:grid-cols-3">
          {cost.timeline.map(row => <li key={row.month} className="border-b border-border py-2 text-sm">Month {row.month}: <span className="tnum">{money(row.payment)}</span>{row.credit > 0 ? ` (${money(row.credit)} rent discount)` : ""}</li>)}
        </ol>
      </div> : <p className="text-sm text-muted-foreground">Flat monthly {presentation.monthlyIncomplete ? "known subtotal" : "payment"}: {rows.some(row => row.value !== null) ? money(cost.monthlyTotal) : "Needs confirmation"}{cost.leaseMonths ? ` for ${cost.leaseMonths} months` : " · lease term needs confirmation"}. Excludes upfront charges{presentation.monthlyIncomplete ? " and unconfirmed costs" : ""}.</p>}
      {unit.cost.referralBonus ? <p className="text-xs text-muted-foreground">Conditional {money(unit.cost.referralBonus)} referral bonus excluded until confirmed.</p> : null}

      <div className="surface p-4">
        <Button variant="ghost"
          onClick={() => setEditing((v) => !v)}
          aria-expanded={editing}
          className="flex w-full items-center justify-between font-semibold"
        >
          Editable assumptions
          <span className="text-muted-foreground">{editing ? "−" : "+"}</span>
        </Button>
        {editing ? (
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {OVERRIDE_FIELDS.map((f) => {
              const source =
                f.key === "parking"
                  ? unit.cost.parking
                  : f.key === "petRent"
                    ? unit.cost.petRent
                    : unit.cost[f.key];
              return (
                <Field
                  key={f.key}
                  label={f.label}
                  hint={(source === "unknown" || source === null) ? "Listing: needs confirmation" : `Listing: ${money(Number(source))}`}
                >
                  <Input
                    type="number"
                    inputMode="numeric"
                    placeholder={(source === "unknown" || source === null) ? "Unknown" : String(source)}
                    value={a.overrides[f.key] ?? ""}
                    onChange={(e) => setOverride(f.key, e.target.value)}
                  />
                </Field>
              );
            })}
            <Field label="Lease length (months)" hint={unit.cost.leaseMonths === null ? "Listing: Needs confirmation" : `Listing: ${unit.cost.leaseMonths}`}>
              <Input
                type="number"
                min={1}
                max={24}
                value={a.leaseMonths ?? ""}
                placeholder={unit.cost.leaseMonths === null ? "Needs confirmation" : String(unit.cost.leaseMonths)}
                onChange={(e) =>
                  set({ leaseMonths: e.target.value ? Number(e.target.value) : undefined })
                }
              />
            </Field>
          </div>
        ) : null}
        {editing ? <div className="mt-3"><Button size="sm" variant="outline" onClick={() => setAssumptions(unit.id, defaultAssumptions)}>Reset assumptions</Button></div> : null}
        <details className="mt-3 text-xs text-muted-foreground">
          <summary className="cursor-pointer font-medium text-foreground">Sources and assumptions</summary>
          <ul className="mt-1 list-disc space-y-0.5 pl-4">
            <li>Rent, fees and concessions: Listing records; unpublished amounts need confirmation.</li>
            <li>Utilities and insurance: Known listing values or editable renter assumptions, when available.</li>
            <li>Edited values are personal assumptions, not confirmed property charges.</li>
            <li>Deposits are one-time and excluded from monthly figures.</li>
            <li>No renewal increase is assumed.</li>
          </ul>
        </details>
      </div>

    </section>
  );
}

function Stat({
  label,
  value,
  note,
  emphasis,
}: {
  label: string;
  value: string;
  note?: string;
  emphasis?: boolean;
}) {
  return (
    <div className={emphasis ? "rounded-xl bg-secondary p-3" : "rounded-xl border border-border p-3"}>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-xl font-semibold tnum">{value}</p>
      {note ? <p className="mt-1 text-xs text-muted-foreground">{note}</p> : null}
    </div>
  );
}
