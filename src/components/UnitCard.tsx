import { Link } from "@tanstack/react-router";
import { SafeImage } from "@/components/SafeImage";
import { moneyOrNA, computeCost, defaultAssumptions, money } from "@/lib/cost";
import { useStore } from "@/lib/store";
import type { Unit } from "@/lib/types";
import { Button, Pill } from "./ui";
import { cn } from "@/lib/utils";
import type { Match } from "@/lib/apartment-search";
import { CalendarPlus, Heart } from "lucide-react";
import { COMPARE_LIMIT } from '@/lib/compare-selection';
import { coverImageFor } from "@/lib/real-data/cover-images";

export function UnitCard({
  unit,
  selected,
  onSelect,
  match,
  fromAI = false,
  fromAISearch = false,
  alternativeReasons = [],
  layout = "grid",
  savedCompare = false,
}: {
  unit: Unit;
  selected?: boolean;
  onSelect?: () => void;
  match?: Match | undefined;
  fromAI?: boolean;
  fromAISearch?: boolean;
  alternativeReasons?: string[];
  layout?: "list" | "grid";
  savedCompare?: boolean;
}) {
  const { state, toggleSave, isSaved, toggleCompare, planTour } = useStore();
  const cost =
    match?.cost ?? computeCost(unit.cost, state.costAssumptions[unit.id] ?? defaultAssumptions);
  const inCompare = state.compare.includes(unit.id);

  return (
    <article
      onMouseEnter={onSelect}
      className={cn(
        "surface overflow-hidden transition-shadow",
        layout === "list" && "md:grid md:grid-cols-[280px_minmax(0,1fr)]",
        selected && "ring-2 ring-primary",
      )}
    >
      <Link
        to="/unit/$unitId"
        params={{ unitId: unit.id }}
        search={fromAI ? { fromAI: true, fromAISearch } : {}}
        className={cn("block", layout === "list" && "md:h-full")}
      >
        <div className={cn("relative", layout === "list" && "md:h-full")}><SafeImage
          src={unit.photo}
          alt={`${unit.building} unit ${unit.unit}`}
          loading="lazy"
          width={1280}
          height={864}
          className={cn("aspect-[16/10] w-full object-cover", layout === "list" && "md:aspect-auto md:h-full md:min-h-[240px]")}
        /><span className="absolute left-3 top-3 rounded-full bg-card/95 px-2 py-1 text-[10px] font-medium text-muted-foreground">{unit.dataSource === "official" ? "Official listing" : "Demo Data"}</span>{coverImageFor(unit.buildingId ?? "")?.kind === "rendering" ? <span className="absolute right-3 top-3 rounded-full bg-concern/95 px-2 py-1 text-[10px] font-medium text-white">Rendering, not a photo</span> : null}</div>
      </Link>
      <div className={cn("space-y-3 p-4", layout === "list" && "md:min-w-0")}>
        {match && (
          <div className="flex items-center justify-between gap-2">
            <Pill tone={alternativeReasons.length ? "concern" : "sage"}>{match.score}% Estimated {alternativeReasons.length ? "Alternative Fit" : "Match"}</Pill>
            <span className="text-xs text-muted-foreground">Computed fit · Demo Data</span>
          </div>
        )}
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
          <div className="min-w-0">
            <Link
              to="/unit/$unitId"
              params={{ unitId: unit.id }}
              search={fromAI ? { fromAI: true, fromAISearch } : {}}
              className="block text-base font-semibold hover:underline"
            >
              {unit.building}
            </Link>
            <p className="truncate text-sm text-muted-foreground">{unit.neighborhood}</p>
          </div>
          <div className="text-right">
            <p className="text-base font-semibold tnum">{moneyOrNA(unit.cost.rent)}</p>
            <p className="text-xs text-muted-foreground">base rent</p>
          </div>
        </div>

        <p className="text-sm text-muted-foreground">
          {unit.beds === 0 ? "Studio" : `${unit.beds} bd`} · {unit.baths} ba · <span className="tnum">{unit.sqft}</span> sq ft · floor{" "}
          {unit.floor}
        </p>

        <div className="rounded-lg bg-muted px-3 py-2 text-sm">
          <span className="font-medium tnum">{money(cost.monthlyTotal)}</span>{" "}
          <span className="text-muted-foreground">{cost.incomplete && unit.dataSource === "official" ? "known monthly charges only (not a full total)" : "est. monthly total before concessions"}</span>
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
        {alternativeReasons.length > 0 && <div className="border-y border-border py-2 text-xs text-concern"><p className="font-semibold">Relevant alternative · Not a full match</p><p className="mt-1">{alternativeReasons.join(" · ")}</p></div>}
        {fromAI && <p className="text-xs text-muted-foreground">Destination-specific commute: Estimate unavailable</p>}

        {match && (
          <div className="space-y-2 border-t border-border pt-3 text-sm">
            <p className="font-medium">{alternativeReasons.length ? "Why Consider This Alternative" : "Why This Matches You"}</p>
            <p className="text-muted-foreground">{match.reasons.join(" · ")}</p>
            {match.tradeoffs.length > 0 && (
              <p>
                <span className="font-medium">Things to Consider: </span>
                <span className="text-muted-foreground">{match.tradeoffs.join(" · ")}</span>
              </p>
            )}
            <details className="text-xs text-concern">
              <summary className="cursor-pointer">{match.unknowns.length} things to verify</summary>
              <ul className="mt-2 list-disc space-y-1 pl-4">
                {match.unknowns.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
            </details>
          </div>
        )}

        <div className={cn("gap-1.5", savedCompare ? "flex flex-wrap" : "grid grid-cols-[auto_auto_minmax(0,1fr)]")}>
          <Button
            size="sm"
            variant={isSaved(unit.id) ? "secondary" : "outline"}
            onClick={() => toggleSave(unit.id)}
            aria-pressed={isSaved(unit.id)}
          >
            {savedCompare && <Heart className="size-4" />}
            {isSaved(unit.id) ? "Saved" : "Save"}
          </Button>
          <Button
            size="sm"
            variant={inCompare ? "secondary" : "outline"}
            onClick={() => toggleCompare(unit.id)}
            aria-pressed={inCompare}
            disabled={savedCompare && !inCompare && state.compare.length >= COMPARE_LIMIT}
          >
            {savedCompare ? (inCompare ? "Remove from compare" : "Add to compare") : (inCompare ? "In Compare" : "Compare")}
          </Button>
          <Link
            to="/unit/$unitId"
            params={{ unitId: unit.id }}
            search={fromAI ? { fromAI: true, fromAISearch } : {}}
            className="inline-flex min-h-11 items-center justify-center rounded-lg px-3 text-[13px] font-medium text-primary hover:bg-secondary/60"
          >
            {fromAI ? "View Details" : "View unit"}
          </Link>
        </div>
        {fromAI && <Button variant="outline" size="sm" className="w-full" disabled={state.tours.some(t => t.unitId === unit.id && !t.completed)} onClick={() => planTour(unit.id, "", "")}><CalendarPlus className="size-4"/>{state.tours.some(t => t.unitId === unit.id && !t.completed) ? "In Tour Plan" : "Add to Tour Plan"}</Button>}
      </div>
    </article>
  );
}
