import { createFileRoute, Link } from "@tanstack/react-router";
import { SafeImage } from "@/components/SafeImage";
import { useMemo, useState } from "react";
import { getUnit, units } from "@/lib/data";
import { moneyOrNA, computeCost, defaultAssumptions, money } from "@/lib/cost";
import { computeSun, scenarioFromUnit } from "@/lib/sun";
import { useStore } from "@/lib/store";
import { Button, Empty, Pill, Toggle } from "@/components/ui";
import { cn } from "@/lib/utils";
import type { Unit } from "@/lib/types";
import { Trash2, X } from "lucide-react";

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
  const { state, setCompare, toggleCompare } = useStore();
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
      if (!sc) return "Sunlight not measured";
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
      { label: "Base rent", priority: "cost", render: (u) => ({ text: moneyOrNA(u.cost.rent) }) },
      {
        label: "Rent concessions",
        priority: "cost",
        render: (u) => ({ text: u.cost.credits.length ? u.cost.credits.map(c => `${money(c.amount)} credit · month ${c.month}`).join("; ") : "None listed" }),
      },
      {
        label: "Estimated effective rent",
        priority: "cost",
        render: (u) => { const c = costOf(u); return { text: money(c.rent - c.totalCredits / c.leaseMonths, true) }; },
      },
      { label: "Estimated utilities", priority: "cost", render: (u) => ({ text: money(costOf(u).utilities) }) },
      { label: "Parking cost", priority: "cost", render: (u) => ({ text: u.cost.parking === "unknown" ? "Not available" : `${money(u.cost.parking)} / month${(state.costAssumptions[u.id] ?? defaultAssumptions).parkingOn ? " · included in total" : " · not included in total"}` }) },
      { label: "Other recurring fees", priority: "cost", render: (u) => ({ text: `${money(costOf(u).requiredFees)} required fees · ${money(costOf(u).insurance)} insurance · pet rent: ${u.cost.petRent === "unknown" ? "Not available" : money(u.cost.petRent)}` }) },
      {
        label: "Estimated true monthly cost",
        priority: "cost",
        render: (u) => { const c = costOf(u); return { text: `${money(c.monthlyTotal)}${c.incomplete ? " · incomplete estimate" : ""}` }; },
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
        render: (u) => ({ text: Number.isFinite(u.commuteMin) ? `about ${u.commuteMin} min (demo estimate; destination routing not available)` : "Not available" }),
      },
      {
        label: "Size & layout",
        priority: "space",
        render: (u) => ({
          text: `${u.sqft} sq ft · ${u.beds} bd / ${u.baths} ba · floor ${u.floor}`,
        }),
      },
      {
        label: "Bedrooms & bathrooms",
        priority: "space",
        render: (u) => ({ text: `${u.beds} bd / ${u.baths} ba` }),
      },
      { label: "Square footage", priority: "space", render: (u) => ({ text: Number.isFinite(u.sqft) ? `${u.sqft} sq ft` : "Not available" }) },
      { label: "Floor", priority: "space", render: (u) => ({ text: Number.isFinite(u.floor) ? String(u.floor) : "Not available" }) },
      { label: "Window orientation", priority: "light", render: (u) => ({ text: u.orientation ? u.orientation[0]?.toUpperCase() + u.orientation.slice(1) : "Not available" }) },
      { label: "Window view / obstructions", priority: "light", render: (u) => ({ text: u.windows.length ? u.windows.map(w => `${w.label}: ${w.view || "Not available"}`).join(" · ") : "Not available" }) },
      {
        label: "Estimated sunlight",
        priority: "light",
        render: (u) => ({ text: `${sunOf(u)} · simulation`, tone: "sage" }),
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
          text: u.noiseNote ?? "Not available",
          tone: u.noiseNote ? "concern" : "muted",
        }),
      },
      {
        label: "Pets",
        priority: "pets",
        render: (u) => ({
          text: u.petPolicy === "unknown" ? "Not available" : u.petPolicy,
          tone: u.petPolicy === "unknown" ? "concern" : undefined,
        }),
      },
      { label: "Parking", priority: "parking", render: (u) => ({ text: u.parkingPolicy }) },
      {
        label: "Amenities",
        priority: "amenities",
        render: (u) => ({ text: u.amenities.join(", ") || "Not available" }),
      },
      {
        label: "Management",
        render: (u) => ({
          text: u.management
            ? `${u.management.manager} · ${u.management.scope}${u.management.portfolio === "unknown" ? " · portfolio unknown" : ""}`
            : "Not listed on official page",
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
        title="Compare"
        body="No apartments selected yet. Add apartments to Compare to see them side by side."
        action={
          <Link
            to="/"
            className="mt-2 inline-flex h-9 items-center rounded-xl bg-primary px-4 text-sm font-medium text-primary-foreground"
          >
            Browse Apartments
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
        <div className="flex flex-wrap justify-end gap-2">
          <Button size="sm" variant="outline" onClick={() => setChanging(true)}>Change Units</Button>
          <Button size="sm" variant="ghost" onClick={() => setCompare([])}><Trash2 size={14} />Clear all</Button>
        </div>
      </div>

      <div className="flex flex-wrap gap-4">
        <Toggle label="Highlight Differences" checked={highlight} onChange={setHighlight} />
        <Toggle
          label="Show Priority Rows First"
          checked={priorityFirst}
          onChange={setPriorityFirst}
        />
      </div>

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

      <div className="overflow-x-auto rounded-lg border border-border" role="region" aria-label="Apartment comparison" tabIndex={0}>
        <table className="w-full min-w-[640px] table-fixed text-sm">
          <caption className="sr-only">Manually selected apartments — side-by-side comparison</caption>
          <thead className="bg-card">
            <tr>
              <th scope="col" className="w-40 px-3 py-4 text-left align-top font-medium text-muted-foreground">Feature<Pill tone="muted" className="mt-2">Demo Data</Pill></th>
              {selected.map(u => <th scope="col" key={u.id} className="border-l border-border px-3 py-4 text-left align-top">
                <SafeImage src={u.photo} alt={u.building} className="mb-3 aspect-[3/2] w-full rounded-lg object-cover" />
                <Link to="/unit/$unitId" params={{ unitId: u.id }} className="font-semibold hover:underline">{u.building} {u.unit}</Link>
                <p className="mt-1 text-xs font-normal text-muted-foreground">{u.neighborhood || "Not available"}</p>
                {u.officialUrl ? <a className="mt-1 block text-xs font-normal underline" href={u.officialUrl} target="_blank" rel="noopener noreferrer">Official property website</a> : null}
                <Button size="sm" variant="ghost" className="mt-2" aria-label={`Remove ${u.building} from Compare`} onClick={() => toggleCompare(u.id)}><X size={14} />Remove</Button>
              </th>)}
            </tr>
          </thead>
          <tbody>
            {orderedRows.map(row => {
              const values = selected.map(u => row.render(u));
              const differs = new Set(values.map(v => v.text)).size > 1;
              return <tr key={row.label} className={cn("border-t border-border align-top", highlight && differs && "bg-secondary/40")}>
                <th scope="row" className="px-3 py-3 text-left font-medium">{row.label}{row.priority && priorities.includes(row.priority) && <Pill tone="sage" className="mt-1">priority</Pill>}</th>
                {selected.map((u, i) => <td key={u.id} className={cn("border-l border-border px-3 py-3 tnum break-words", values[i]?.tone === "concern" && "text-concern", values[i]?.tone === "muted" && "text-muted-foreground")}>{values[i]?.text || "Not available"}</td>)}
              </tr>;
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
                  disabled={!on && selected.length >= 3}
                  onClick={() => toggleCompare(u.id)}
                >
                  {u.building} {u.unit}
                </Button>
              );
            })}
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            Three apartments maximum. Remove one before adding another.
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
  const largest = all.reduce((a, b) => ((a.sqft ?? -1) >= (b.sqft ?? -1) ? a : b));
  const fastest = all.reduce((a, b) => ((a.commuteMin ?? Infinity) <= (b.commuteMin ?? Infinity) ? a : b));

  if (cheapest.id === unit.id)
    strengths.push("Lowest lease-average monthly cost of the units compared");
  else
    tradeoffs.push(
      `Costs about ${money(cost(unit).leaseAverage - cost(cheapest).leaseAverage, true)} more per month on average than ${cheapest.building}`,
    );
  if (largest.id === unit.id && all.length > 1) strengths.push("Most floor area");
  if (fastest.id === unit.id && all.length > 1 && unit.commuteMin !== null) strengths.push("Shortest estimated commute");
  else if (all.length > 1 && unit.commuteMin !== null && fastest.commuteMin !== null)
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
