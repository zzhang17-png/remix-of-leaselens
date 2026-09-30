import { Link } from "@tanstack/react-router";
import { computeCost, defaultAssumptions, money } from "@/lib/cost";
import { useStore } from "@/lib/store";
import type { Unit } from "@/lib/types";
import { Button, Pill } from "./ui";
import { cn } from "@/lib/utils";

export function UnitCard({
  unit,
  selected,
  onSelect,
}: {
  unit: Unit;
  selected?: boolean;
  onSelect?: () => void;
}) {
  const { state, toggleSave, isSaved, toggleCompare } = useStore();
  const cost = computeCost(unit.cost, state.costAssumptions[unit.id] ?? defaultAssumptions);
  const inCompare = state.compare.includes(unit.id);

  return (
    <article
      onMouseEnter={onSelect}
      className={cn(
        "surface overflow-hidden transition-shadow",
        selected && "ring-2 ring-primary",
      )}
    >
      <Link to="/unit/$unitId" params={{ unitId: unit.id }} className="block">
        <img
          src={unit.photo}
          alt={`${unit.building} unit ${unit.unit}`}
          loading="lazy"
          width={1280}
          height={864}
          className="aspect-[16/10] w-full object-cover"
        />
      </Link>
      <div className="space-y-3 p-4">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
          <div className="min-w-0">
            <Link
              to="/unit/$unitId"
              params={{ unitId: unit.id }}
              className="block truncate text-base font-semibold hover:underline"
            >
              {unit.building} · {unit.unit}
            </Link>
            <p className="truncate text-sm text-muted-foreground">{unit.neighborhood}</p>
          </div>
          <div className="text-right">
            <p className="text-base font-semibold tnum">{money(unit.cost.rent)}</p>
            <p className="text-xs text-muted-foreground">base rent</p>
          </div>
        </div>

        <p className="text-sm text-muted-foreground">
          {unit.beds} bd · {unit.baths} ba · <span className="tnum">{unit.sqft}</span> sq ft · floor{" "}
          {unit.floor}
        </p>

        <div className="rounded-lg bg-muted px-3 py-2 text-sm">
          <span className="font-medium tnum">{money(cost.monthlyTotal)}</span>{" "}
          <span className="text-muted-foreground">est. monthly total before concessions</span>
          {cost.incomplete ? (
            <span className="mt-1 block text-xs text-concern">Incomplete estimate</span>
          ) : null}
        </div>

        <div className="flex flex-wrap gap-1.5">
          <Pill tone="sun">☀ {unit.sunlightSummary}</Pill>
          {unit.offer ? <Pill tone="sage">{unit.offer}</Pill> : null}
          <Pill tone="muted">{unit.availability}</Pill>
          {unit.petPolicy === "unknown" ? (
            <Pill tone="concern">Pets: needs confirmation</Pill>
          ) : null}
        </div>

        <p className="text-sm text-muted-foreground">{unit.features.join(" · ")}</p>

        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant={isSaved(unit.id) ? "secondary" : "outline"}
            onClick={() => toggleSave(unit.id)}
          >
            {isSaved(unit.id) ? "Saved" : "Save"}
          </Button>
          <Button
            size="sm"
            variant={inCompare ? "secondary" : "outline"}
            onClick={() => toggleCompare(unit.id)}
          >
            {inCompare ? "In Compare" : "Add to Compare"}
          </Button>
          <Link
            to="/unit/$unitId"
            params={{ unitId: unit.id }}
            className="inline-flex h-8 items-center rounded-lg px-3 text-[13px] font-medium text-primary hover:bg-secondary/60"
          >
            View unit
          </Link>
        </div>
      </div>
    </article>
  );
}
