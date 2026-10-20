import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { getUnit, units } from "@/lib/data";
import { computeCost, defaultAssumptions, money } from "@/lib/cost";
import { computeSun, scenarioFromUnit } from "@/lib/sun";
import { useStore } from "@/lib/store";
import { Button, Empty, Pill, Toggle } from "@/components/ui";
import { cn } from "@/lib/utils";
import type { Unit } from "@/lib/types";
import { AIComparison } from "@/components/AIComparison";

export const Route = createFileRoute("/compare")({
  head: () => ({
    meta: [
      { title: "Compare units — Lease Lens" },
      {
        name: "description",
        content:
          "Compare two or three demo apartments side by side on cost, light, space, commute and your own notes.",
      },
      { property: "og:title", content: "Compare units — Lease Lens" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      {
        property: "og:description",
        content: "Side-by-side cost, sunlight and open questions for your shortlisted apartments.",
      },
    ],
  }),
  component: ComparePage,
});

interface RowDef {
  label: string;
  priority?: string;
  render: (u: Unit) => { text: string; tone?: "concern" | "sage" | "muted"; link?: string };
}

function ComparePage() {
  const { state, setCompare } = useStore();
  const [highlight, setHighlight] = useState(true);
  const [priorityFirst, setPriorityFirst] = useState(true);
  const [changing, setChanging] = useState(false);

  const selected = state.compare.map(getUnit).filter(Boolean) as Unit[];
  const priorities = state.preferences.priorities;

  const rows: RowDef[] = useMemo(() => {
    const costOf = (u: Unit) =>
      computeCost(u.cost, state.costAssumptions[u.id] ?? defaultAssumptions);
    const sunOf = (u: Unit) => {
      const sc = state.compareScenarios[u.id] ?? scenarioFromUnit(u);
      const morning = computeSun({ ...sc, time: 9 }, sc.orientation).intensity;
      const afternoon = computeSun({ ...sc, time: 16 }, sc.orientation).intensity;
      const label =
        morning > afternoon
          ? "Stronger morning light"
          : afternoon > 0.1
            ? "Stronger afternoon light"
            : "Limited direct light";
      return `${label}${sc.custom ? " (custom scenario)" : ""}`;
    };
    return [
      { label: "Base rent", priority: "cost", render: (u) => ({ text: money(u.cost.rent) }) },
      {
        label: "Monthly total before concessions",
        priority: "cost",
        render: (u) => ({ text: money(costOf(u).monthlyTotal) }),
      },
      {
        label: "Lease-average monthly",
        priority: "cost",
        render: (u) => ({ text: money(costOf(u).leaseAverage, true) }),
      },
      {
        label: "Payment after credits end",
        priority: "cost",
        render: (u) => ({ text: money(costOf(u).monthlyTotal) }),
      },
      {
        label: "Move-in amount",
        priority: "cost",
        render: (u) => {
          const c = costOf(u);
          return { text: `${money(c.moveInTotal)} (${money(c.moveInRefundable)} refundable)` };
        },
      },
      {
        label: "Commute",
        priority: "commute",
        render: (u) => ({ text: `about ${u.commuteMin} min (estimated)` }),
      },
      {
        label: "Size & layout",
        priority: "space",
        render: (u) => ({
          text: `${u.sqft} sq ft · ${u.beds} bd / ${u.baths} ba · floor ${u.floor}`,
        }),
      },
      {
        label: "Estimated sunlight",
        priority: "light",
        render: (u) => ({ text: sunOf(u), tone: "sage" }),
      },
      {
        label: "Your light observations",
        priority: "light",
        render: (u) => {
          const obs = state.observations.filter((o) => o.unitId === u.id);
          return {
            text: obs.length
              ? obs.map((o) => `${o.date}: ${o.level} in ${o.room}`).join(" · ")
              : "None recorded",
            tone: obs.length ? "sage" : "muted",
          };
        },
      },
      {
        label: "Noise concerns",
        priority: "quiet",
        render: (u) => ({
          text: u.noiseNote ?? "Nothing reported",
          tone: u.noiseNote ? "concern" : "muted",
        }),
      },
      {
        label: "Pets",
        priority: "pets",
        render: (u) => ({
          text: u.petPolicy === "unknown" ? "Needs confirmation" : u.petPolicy,
          tone: u.petPolicy === "unknown" ? "concern" : undefined,
        }),
      },
      { label: "Parking", priority: "parking", render: (u) => ({ text: u.parkingPolicy }) },
      {
        label: "Amenities",
        priority: "amenities",
        render: (u) => ({ text: u.amenities.join(", ") }),
      },
      {
        label: "Management",
        render: (u) => ({
          text: `${u.management.manager} · ${u.management.scope}${u.management.portfolio === "unknown" ? " · portfolio unknown" : ""}`,
        }),
      },
      {
        label: "Your concerns",
        render: (u) => {
          const cs = state.concerns.filter((c) => c.unitId === u.id && !c.resolved);
          return {
            text: cs.length ? cs.map((c) => `${c.topic}: ${c.text}`).join(" · ") : "None",
            tone: cs.length ? "concern" : "muted",
          };
        },
      },
      {
        label: "Unanswered questions",
        render: (u) => {
          const items = state.tours
            .filter((t) => t.unitId === u.id)
            .flatMap((t) => t.checklist)
            .filter((c) => c.status === "Still unanswered" || c.status === "To check");
          return {
            text: items.length
              ? `${items.length} open · ${items.map((i) => i.question).join(" · ")}`
              : "None",
            tone: items.length ? "concern" : "muted",
          };
        },
      },
      {
        label: "Tour observations you marked",
        render: (u) => {
          const items = state.tours
            .filter((t) => t.unitId === u.id)
            .flatMap((t) => t.checklist)
            .filter((c) => c.includeInCompare && c.answer);
          return {
            text: items.length
              ? items.map((i) => `${i.topic}: ${i.answer}`).join(" · ")
              : "None selected",
            tone: items.length ? "sage" : "muted",
          };
        },
      },
    ];
  }, [state]);

  const orderedRows = priorityFirst
    ? [...rows].sort((a, b) => {
        const ai = a.priority ? priorities.indexOf(a.priority) : -1;
        const bi = b.priority ? priorities.indexOf(b.priority) : -1;
        const av = ai === -1 ? 99 : ai;
        const bv = bi === -1 ? 99 : bi;
        return av - bv;
      })
    : rows;

  if (selected.length === 0) {
    return (
      <Empty
        title="Nothing to compare yet"
        body="Add units from Discover or Saved to compare cost, light and your own notes side by side."
        action={
          <Link
            to="/"
            className="mt-2 inline-flex h-9 items-center rounded-xl bg-primary px-4 text-sm font-medium text-primary-foreground"
          >
            Browse units
          </Link>
        }
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold">Compare</h1>
          <p className="text-sm text-muted-foreground">
            {selected.length === 1
              ? "Add a second unit to make this useful."
              : `${selected.length} units, using the same cost and sunlight calculations as the listings.`}
          </p>
        </div>
        <Button size="sm" variant="outline" onClick={() => setChanging(true)}>
          Change Units
        </Button>
      </div>

      <div className="flex flex-wrap gap-4">
        <Toggle label="Highlight Differences" checked={highlight} onChange={setHighlight} />
        <Toggle
          label="Show Priority Rows First"
          checked={priorityFirst}
          onChange={setPriorityFirst}
        />
      </div>

      <AIComparison />

      {selected.length === 1 ? (
        <div className="surface p-4 text-sm">
          <p className="font-medium">Add another unit</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {units
              .filter((u) => !state.compare.includes(u.id))
              .map((u) => (
                <Button
                  key={u.id}
                  size="sm"
                  variant="outline"
                  onClick={() => setCompare([...state.compare, u.id])}
                >
                  {u.building} {u.unit}
                </Button>
              ))}
          </div>
        </div>
      ) : null}

      <div className="surface overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="sticky top-0 z-10 bg-card">
            <tr>
              <th className="w-56 px-3 py-3 text-left font-medium text-muted-foreground">Row</th>
              {selected.map((u) => (
                <th key={u.id} className="min-w-52 border-l border-border px-3 py-3 text-left">
                  <Link
                    to="/unit/$unitId"
                    params={{ unitId: u.id }}
                    className="font-semibold hover:underline"
                  >
                    {u.building} {u.unit}
                  </Link>
                  <p className="text-xs font-normal text-muted-foreground">{u.neighborhood}</p>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {orderedRows.map((row) => {
              const values = selected.map((u) => row.render(u));
              const differs = new Set(values.map((v) => v.text)).size > 1;
              return (
                <tr
                  key={row.label}
                  className={cn(
                    "border-t border-border align-top",
                    highlight && differs && "bg-secondary/40",
                  )}
                >
                  <th className="px-3 py-3 text-left font-medium">
                    {row.label}
                    {row.priority && priorities.includes(row.priority) ? (
                      <Pill tone="sage" className="ml-2">
                        priority
                      </Pill>
                    ) : null}
                  </th>
                  {values.map((v, i) => (
                    <td
                      key={selected[i]?.id ?? i}
                      className={cn(
                        "border-l border-border px-3 py-3 tnum",
                        v.tone === "concern" && "text-concern",
                        v.tone === "muted" && "text-muted-foreground",
                      )}
                    >
                      {v.text}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <p className="text-xs text-muted-foreground">
        Listing information and your own observations are both shown with dates. Neither overwrites
        the other.
      </p>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {selected.map((u) => (
          <SummaryCard key={u.id} unit={u} all={selected} />
        ))}
      </div>

      {changing ? (
        <div className="surface p-4">
          <p className="font-medium">Choose up to three units</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {units.map((u) => {
              const on = state.compare.includes(u.id);
              return (
                <Button
                  key={u.id}
                  size="sm"
                  variant={on ? "secondary" : "outline"}
                  onClick={() =>
                    setCompare(
                      on
                        ? state.compare.filter((x) => x !== u.id)
                        : [...state.compare, u.id].slice(-3),
                    )
                  }
                >
                  {u.building} {u.unit}
                </Button>
              );
            })}
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            Picking a fourth replaces the oldest selection.
          </p>
          <Button className="mt-3" size="sm" onClick={() => setChanging(false)}>
            Done
          </Button>
        </div>
      ) : null}
    </div>
  );
}

function SummaryCard({ unit, all }: { unit: Unit; all: Unit[] }) {
  const { state } = useStore();
  const priorities = state.preferences.priorities;
  const cost = (u: Unit) => computeCost(u.cost, state.costAssumptions[u.id] ?? defaultAssumptions);

  const strengths: string[] = [];
  const tradeoffs: string[] = [];
  const questions: string[] = [];

  const cheapest = all.reduce((a, b) => (cost(a).leaseAverage <= cost(b).leaseAverage ? a : b));
  const largest = all.reduce((a, b) => (a.sqft >= b.sqft ? a : b));
  const fastest = all.reduce((a, b) => (a.commuteMin <= b.commuteMin ? a : b));

  if (cheapest.id === unit.id)
    strengths.push("Lowest lease-average monthly cost of the units compared");
  else
    tradeoffs.push(
      `Costs about ${money(cost(unit).leaseAverage - cost(cheapest).leaseAverage, true)} more per month on average than ${cheapest.building}`,
    );
  if (largest.id === unit.id && all.length > 1) strengths.push("Most floor area");
  if (fastest.id === unit.id && all.length > 1) strengths.push("Shortest estimated commute");
  else if (all.length > 1)
    tradeoffs.push(
      `Commute is ${unit.commuteMin - fastest.commuteMin} min longer than ${fastest.building}`,
    );
  if (!unit.obstructed) strengths.push("No recorded obstruction on the main windows");
  else tradeoffs.push("Main windows face a nearby building");
  if (unit.noiseNote) tradeoffs.push(unit.noiseNote);
  if (unit.cost.credits.length > 0) tradeoffs.push("Payments rise once the rent credits end");
  if (unit.petPolicy === "unknown") questions.push("Pet policy and pet rent");
  if (unit.cost.petRent === "unknown") questions.push("Whether pet rent applies at all");
  unit.building_info
    .filter((b) => b.source === "Not yet verified")
    .forEach((b) => questions.push(b.label));
  state.concerns
    .filter((c) => c.unitId === unit.id && !c.resolved)
    .forEach((c) => questions.push(c.text));

  const bestFor = priorities
    .filter((p) => {
      if (p === "cost") return cheapest.id === unit.id;
      if (p === "space") return largest.id === unit.id;
      if (p === "commute") return fastest.id === unit.id;
      if (p === "light") return !unit.obstructed;
      if (p === "quiet") return !unit.noiseNote;
      if (p === "pets") return unit.petPolicy !== "unknown";
      if (p === "amenities") return unit.amenities.length >= 4;
      return false;
    })
    .slice(0, 3);

  return (
    <div className="surface p-4 text-sm">
      <p className="font-semibold">
        {unit.building} {unit.unit}
      </p>
      <p className="mt-2 text-xs text-muted-foreground uppercase">Best for</p>
      <p>{bestFor.length ? bestFor.join(", ") : "None of your top three priorities outright"}</p>
      <p className="mt-2 text-xs text-muted-foreground uppercase">Strengths</p>
      <ul className="list-disc pl-4">
        {strengths.length ? (
          strengths.map((s) => <li key={s}>{s}</li>)
        ) : (
          <li>Nothing stands out on known data</li>
        )}
      </ul>
      <p className="mt-2 text-xs text-muted-foreground uppercase">Tradeoffs</p>
      <ul className="list-disc pl-4">
        {tradeoffs.length ? tradeoffs.map((s) => <li key={s}>{s}</li>) : <li>None recorded</li>}
      </ul>
      <p className="mt-2 text-xs text-muted-foreground uppercase">Questions to confirm</p>
      <ul className="list-disc pl-4">
        {questions.length ? (
          questions.map((s) => <li key={s}>{s}</li>)
        ) : (
          <li>Nothing outstanding</li>
        )}
      </ul>
      <p className="mt-3 text-xs text-muted-foreground">
        Based only on your ranked priorities and the data present. No overall winner is declared.
      </p>
    </div>
  );
}
