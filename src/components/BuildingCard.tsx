import type React from "react";
import { Link } from "@tanstack/react-router";
import { SafeImage } from "../components/SafeImage";
import { Heart } from "lucide-react";
import { moneyOrNA } from "@/lib/cost";
import { useStore } from "@/lib/store";
import type { Unit } from "@/lib/types";
import type { ProximityAssessment } from '@/lib/search-proximity';
import type { BuildingGroup } from "@/lib/real-data/grouping";
import { coverImageFor } from "@/lib/real-data/cover-images";
import { bedLabel, bathLabel, buildingKeyOf, groupUnitsByBuilding } from "@/lib/real-data/grouping";
import { Button, Pill } from "./ui";
import { cn } from "@/lib/utils";

/**
 * One card per apartment building (real-data mode). Shows the lowest KNOWN rent among the
 * units passed in, which for search results are the units that matched the filters.
 */
export function BuildingCard({
  group,
  selected,
  onSelect,
  reasons,
  unknowns,
  score,
  matchedUnitIds,
  layout = "grid",
  showUnits = false,
  savedCompareControls,
}: {
  group: BuildingGroup;
  selected?: boolean;
  onSelect?: () => void;
  /** AI recommendation reasons for the matching units */
  reasons?: string[];
  unknowns?: string[];
  score?: number;
  /** unit IDs that matched, highlighted in the card */
  matchedUnitIds?: string[];
  layout?: "list" | "grid";
  showUnits?: boolean;
  savedCompareControls?: React.ReactNode;
}) {
  const { isBuildingSaved, toggleSavedBuilding } = useStore();
  const saved = isBuildingSaved(group.buildingId);
  const highlighted = matchedUnitIds ?? group.units.map((u) => u.id);
  const highlightedUnits = group.units.filter((u) => highlighted.includes(u.id));
  const cover = coverImageFor(group.buildingId);

  return (
    <article
      onMouseEnter={onSelect}
      aria-label={`${group.building} building`}
      className={cn(
        "surface overflow-hidden transition-shadow",
        layout === "list" && "md:grid md:grid-cols-[280px_minmax(0,1fr)]",
        selected && "ring-2 ring-primary",
      )}
    >
      <div className={cn("relative", layout === "list" && "md:h-full")}>
        <SafeImage
          src={group.photo}
          alt={cover ? cover.alt : `${group.building} · photo not available`}
          loading="lazy"
          width={1280}
          height={864}
          className={cn("aspect-[16/10] w-full object-cover", layout === "list" && "md:aspect-auto md:h-full md:min-h-[240px]")}
        />
        <span className="absolute left-3 top-3 rounded-full bg-card/95 px-2 py-1 text-[10px] font-medium text-muted-foreground">
          Official listing
        </span>
        {cover?.kind === "rendering" ? (
          <span className="absolute right-3 top-3 rounded-full bg-concern/95 px-2 py-1 text-[10px] font-medium text-white">
            Rendering, not a photo
          </span>
        ) : null}
      </div>
      <div className="space-y-3 p-4">
        {typeof score === "number" && (
          <div className="flex items-center justify-between gap-2">
            <Pill tone="sage">{score}% Estimated {unknowns?.some(x => /needs confirmation|inclusion in unit|not guaranteed|eligibility|proximity is unconfirmed/i.test(x)) ? 'Candidate · unconfirmed' : 'Match'}</Pill>
          </div>
        )}
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
          <div className="min-w-0">
            <Link
              to="/apartments/$buildingId"
              params={{ buildingId: group.buildingId }}
              className="block text-base font-semibold hover:underline"
            >
              {group.building}
            </Link>
            <p className="truncate text-sm text-muted-foreground">{group.neighborhood}</p>
            {group.address ? <p className="truncate text-xs text-muted-foreground">{group.address}</p> : null}
          </div>
          <div className="text-right">
            <p className="text-xs text-muted-foreground">From</p>
            <p className="text-base font-semibold tnum">{moneyOrNA(group.fromRent)}</p>
            <p className="text-xs text-muted-foreground">base rent</p>
          </div>
        </div>

        <p className="text-sm text-muted-foreground">
          {bedLabel(group.bedTypes)} · {bathLabel(group.bathTypes)} ·{" "}
          {highlightedUnits.length} {highlightedUnits.length === 1 ? "unit" : "units"}
          {matchedUnitIds ? " matching" : " available"}
        </p>

        {showUnits ? (
          <details className="text-sm">
            <summary className="min-h-11 cursor-pointer content-center font-medium text-primary">View matching units ({group.units.length})</summary>
            <ul className="divide-y divide-border border-y border-border" aria-label={`Matching units at ${group.building}`}>
              {group.units.map(unit => (
                <li key={unit.id}>
                  <Link to="/unit/$unitId" params={{ unitId: unit.id }} className="flex min-h-11 items-center justify-between gap-3 py-2 hover:bg-secondary/40">
                    <span className="min-w-0"><span className="font-medium">{unit.unit}</span><span className="block text-xs text-muted-foreground">{unit.beds === 0 ? "Studio" : `${unit.beds} bd`} · {unit.baths ?? "?"} ba{unit.sqft === null ? "" : ` · ${unit.sqft} sq ft`}</span></span>
                    <span className="shrink-0 tnum">{moneyOrNA(unit.cost.rent)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </details>
        ) : null}

        {highlightedUnits.length > 0 && matchedUnitIds ? (
          <ul className="space-y-1 text-sm" aria-label="Matching units">
            {highlightedUnits.map((u) => (
              <li key={u.id} className="flex justify-between gap-2">
                <span className="text-muted-foreground">
                  {u.unit} · {u.beds === 0 ? "Studio" : `${u.beds} bd`} · {u.baths ?? "?"} ba
                </span>
                <span className="tnum">{moneyOrNA(u.cost.rent)}</span>
              </li>
            ))}
          </ul>
        ) : null}

        {reasons && reasons.length ? (
          <div className="space-y-2 border-t border-border pt-3 text-sm">
            <p className="font-medium">Why this building matches</p>
            <p className="text-muted-foreground">{reasons.join(" · ")}</p>
            {unknowns && unknowns.length ? (
              <details className="text-xs text-concern">
                <summary className="cursor-pointer">{unknowns.length} things to verify</summary>
                <ul className="mt-2 list-disc space-y-1 pl-4">
                  {unknowns.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ul>
              </details>
            ) : null}
          </div>
        ) : null}

        <div className="flex flex-wrap gap-2">
          <Link
            to="/apartments/$buildingId"
            params={{ buildingId: group.buildingId }}
            className="inline-flex min-h-10 items-center rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground"
          >
            View building
          </Link>
          <Button size="sm" variant="outline" onClick={() => toggleSavedBuilding(group.buildingId)} aria-pressed={saved}>
            <Heart className="size-4" />
            {saved ? "Saved" : "Save building"}
          </Button>
        </div>
        {savedCompareControls}
        {group.officialUrl ? (
          <a className="inline-block text-xs underline" href={group.officialUrl} target="_blank" rel="noopener noreferrer">
            Official property website
          </a>
        ) : null}
      </div>
    </article>
  );
}

/** Structural shape of an AI match, shared by the search aside and the chat cards. */
export interface BuildingMatchInput {
  unit: Unit;
  score: number;
  reasons: string[];
  unknowns: string[];
  alternativeReasons?: string[];
  proximity?: ProximityAssessment | null;
}

/**
 * Real-data mode: AI matches grouped by building, one card per building. The card highlights the
 * matching units and explains the best match. Alternatives stay labeled as not full matches.
 */
export function BuildingMatchCards({ matches, renderStatus }: { matches: BuildingMatchInput[]; renderStatus?: (unit: Unit) => React.ReactNode }) {
  const groups = groupUnitsByBuilding(matches.map((m) => m.unit));
  return (
    <>
      {groups.map((g) => {
        const ms = matches.filter((m) => buildingKeyOf(m.unit) === g.buildingId);
        const best = ms.reduce((a, b) => (b.score > a.score ? b : a));
        const alternative = (best.alternativeReasons ?? []).length > 0;
        return (
          <div key={g.buildingId} className="space-y-2"><BuildingCard
            group={g}
            score={best.score}
            reasons={alternative ? ["Relevant alternative · not a full match", ...(best.alternativeReasons ?? [])] : best.reasons}
            unknowns={best.unknowns}
            matchedUnitIds={ms.map((m) => m.unit.id)}
          />{renderStatus?.(best.unit)}</div>
        );
      })}
    </>
  );
}
