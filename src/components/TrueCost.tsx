import { useState } from "react";
import { computeCost, defaultAssumptions, money } from "@/lib/cost";
import { useStore } from "@/lib/store";
import type { CostAssumptions, Unit } from "@/lib/types";
import { Button, Field, Input, Pill, Toggle } from "./ui";
import { ConcernDialog } from "./SunlightSim";

const OVERRIDE_FIELDS = [
  { key: "rent", label: "Base rent" },
  { key: "requiredFees", label: "Required monthly fees" },
  { key: "utilities", label: "Estimated utilities" },
  { key: "insurance", label: "Renters insurance" },
  { key: "parking", label: "Parking rent" },
  { key: "petRent", label: "Pet rent" },
] as const;

export function TrueCost({ unit }: { unit: Unit }) {
  const { state, setAssumptions, addConcern } = useStore();
  const a: CostAssumptions = state.costAssumptions[unit.id] ?? defaultAssumptions;
  const cost = computeCost(unit.cost, a);
  const [editing, setEditing] = useState(false);
  const [concernOpen, setConcernOpen] = useState(false);

  const set = (patch: Partial<CostAssumptions>) => setAssumptions(unit.id, { ...a, ...patch });
  const setOverride = (key: (typeof OVERRIDE_FIELDS)[number]["key"], value: string) => {
    const next = { ...a.overrides };
    if (value === "") delete next[key];
    else next[key] = Number(value);
    set({ overrides: next });
  };

  const rows = [
    { label: "Base rent", value: cost.rent },
    { label: "Required monthly fees", value: cost.requiredFees },
    { label: "Parking", value: a.parkingOn ? cost.parking : null, off: !a.parkingOn },
    { label: "Pet rent", value: a.petOn ? cost.petRent : null, off: !a.petOn },
    { label: "Estimated utilities", value: cost.utilities },
    { label: "Renters insurance", value: cost.insurance },
  ];

  return (
    <section className="space-y-4">
      <div className="surface space-y-3 p-4">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
          <h3 className="min-w-0 font-semibold">What you would actually pay</h3>
          <div className="flex flex-wrap gap-1.5">
            {cost.edited ? <Pill tone="concern">Edited values</Pill> : null}
            {cost.incomplete ? <Pill tone="concern">Incomplete estimate</Pill> : null}
          </div>
        </div>

        <div className="flex flex-wrap gap-4">
          <Toggle label="Include parking" checked={a.parkingOn} onChange={(v) => set({ parkingOn: v })} />
          <Toggle label="Include a pet" checked={a.petOn} onChange={(v) => set({ petOn: v })} />
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="Monthly total before concessions" value={money(cost.monthlyTotal)} emphasis />
          <Stat label="Lease-average monthly cost" value={money(cost.leaseAverage, true)} emphasis />
          <Stat
            label="Monthly payment after credits end"
            value={money(cost.monthlyTotal)}
            note={cost.totalCredits > 0 ? `${money(cost.totalCredits)} in credits applied earlier` : "No credits"}
          />
          <Stat
            label="Move-in amount"
            value={money(cost.moveInTotal)}
            note={`${money(cost.moveInRefundable)} refundable · ${money(cost.moveInNonRefundable)} nonrefundable`}
          />
        </div>

        <div className="overflow-hidden rounded-xl border border-border">
          <table className="w-full text-sm">
            <tbody>
              {rows.map((r) => (
                <tr key={r.label} className="border-b border-border last:border-0">
                  <td className="px-3 py-2">{r.label}</td>
                  <td className="px-3 py-2 text-right tnum">
                    {r.value === null ? (
                      <span className="text-muted-foreground">{r.off ? "Not included" : "—"}</span>
                    ) : (
                      money(r.value)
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

        {cost.unknowns.length > 0 ? (
          <p className="rounded-lg bg-concern/10 px-3 py-2 text-sm text-concern">
            {cost.unknowns.join(", ")}: Needs confirmation. Shown as zero would be misleading, so this
            estimate is incomplete.
          </p>
        ) : null}
        {unit.cost.petRent === "unknown" ? (
          <p className="text-sm text-muted-foreground">
            Pet rent for this unit is not published — “Needs confirmation.”
          </p>
        ) : null}
      </div>

      <div className="surface p-4">
        <h3 className="font-semibold">Monthly payment timeline</h3>
        <p className="text-sm text-muted-foreground">
          {cost.leaseMonths}-month lease. Credits apply to rent only and never to deposits.
        </p>
        <div className="mt-3 flex items-end gap-1 overflow-x-auto">
          {cost.timeline.map((t) => {
            const max = Math.max(...cost.timeline.map((x) => x.payment)) || 1;
            return (
              <div key={t.month} className="flex min-w-9 flex-1 flex-col items-center gap-1">
                <span className="text-[10px] text-muted-foreground tnum">
                  {t.payment === 0 ? "$0" : Math.round(t.payment)}
                </span>
                <div
                  className={
                    t.credit > 0
                      ? "w-full rounded-t bg-sun"
                      : "w-full rounded-t bg-primary/80"
                  }
                  style={{ height: `${Math.max(4, (t.payment / max) * 110)}px` }}
                  title={`Month ${t.month}: ${money(t.payment)}${t.credit ? ` after ${money(t.credit)} credit` : ""}`}
                />
                <span className="text-[10px] text-muted-foreground tnum">{t.month}</span>
              </div>
            );
          })}
        </div>
        <p className="mt-2 text-sm">
          After credits end you pay <strong className="tnum">{money(cost.monthlyTotal)}</strong> every
          month.
        </p>
        {unit.cost.referralBonus ? (
          <p className="mt-2 text-sm text-muted-foreground">
            A conditional {money(unit.cost.referralBonus)} referral bonus is advertised. It is excluded
            from these figures until confirmed.
          </p>
        ) : null}
      </div>

      <div className="surface p-4">
        <button
          onClick={() => setEditing((v) => !v)}
          aria-expanded={editing}
          className="flex w-full items-center justify-between font-semibold"
        >
          Editable assumptions
          <span className="text-muted-foreground">{editing ? "−" : "+"}</span>
        </button>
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
                  hint={source === "unknown" ? "Listing: needs confirmation" : `Listing: ${money(Number(source))}`}
                >
                  <Input
                    type="number"
                    inputMode="numeric"
                    placeholder={source === "unknown" ? "Unknown" : String(source)}
                    value={a.overrides[f.key] ?? ""}
                    onChange={(e) => setOverride(f.key, e.target.value)}
                  />
                </Field>
              );
            })}
            <Field label="Lease length (months)" hint={`Listing: ${unit.cost.leaseMonths}`}>
              <Input
                type="number"
                min={1}
                max={24}
                value={a.leaseMonths ?? ""}
                placeholder={String(unit.cost.leaseMonths)}
                onChange={(e) =>
                  set({ leaseMonths: e.target.value ? Number(e.target.value) : undefined })
                }
              />
            </Field>
          </div>
        ) : null}
        <div className="mt-3 flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => setAssumptions(unit.id, defaultAssumptions)}
          >
            Reset assumptions
          </Button>
          <Button size="sm" variant="danger" onClick={() => setConcernOpen(true)}>
            Save a Cost Question
          </Button>
        </div>
        <div className="mt-3 rounded-xl bg-muted p-3 text-xs text-muted-foreground">
          <p className="font-medium text-foreground">Sources and assumptions</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-4">
            <li>Rent, fees and concessions: Property-provided (demo listing).</li>
            <li>Utilities: Estimated from unit size; actual usage will differ.</li>
            <li>Insurance: Estimated required minimum policy.</li>
            <li>Deposits are one-time and excluded from monthly figures.</li>
            <li>No renewal increase is assumed.</li>
          </ul>
        </div>
      </div>

      {concernOpen ? (
        <ConcernDialog
          title="Save a cost question"
          onClose={() => setConcernOpen(false)}
          onSave={(text) => {
            addConcern({
              unitId: unit.id,
              topic: "fees & concessions",
              text,
              resolved: false,
              sourceRef: "True Cost section",
            });
            setConcernOpen(false);
          }}
        />
      ) : null}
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
