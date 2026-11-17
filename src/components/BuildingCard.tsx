import { Link } from "@tanstack/react-router";
import { SafeImage } from "../components/SafeImage";
import { Heart } from "lucide-react";
import { moneyOrNA } from "@/lib/cost";
import { useStore } from "@/lib/store";
import type { Unit } from "@/lib/types";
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
  alternativeReasons = [],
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
  alternativeReasons?: string[];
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
      className={cn("surface overflow-hidden transition-shadow", selected && "ring-2 ring-primary")}
    >
      <div className="relative">
        <SafeImage
          src={group.photo}
          alt={cover ? cover.alt : `${group.building} · photo not available`}
          loading="lazy"
          width={1280}
          height={864}
          className="aspect-[16/10] w-full object-cover"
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
            <Pill tone={alternativeReasons.length ? "concern" : "sage"}>{score}% Estimated {alternativeReasons.length ? "Alternative Fit" : "Match"}</Pill>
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
          {matchedUnitIds ? " matching" : " listed"}
        </p>
        <div className="flex flex-wrap gap-1.5" aria-label="Key amenities">
          {group.representative.amenities.slice(0, 3).map(amenity => <Pill key={amenity} tone="muted">{amenity}</Pill>)}
          {!group.representative.amenities.length && <span className="text-xs text-concern">Amenities not listed</span>}
        </div>
        {highlightedUnits.some(unit => /unknown|not listed/i.test(unit.petPolicy)) && <p className="text-xs text-concern">Pet policy needs confirmation.</p>}
        {group.fromRent === null && <p className="text-xs text-concern">Rent needs confirmation.</p>}
        {alternativeReasons.length > 0 && <div className="border-t border-border pt-3 text-sm text-concern"><p className="font-medium">Alternative · Not a full match</p><p>{alternativeReasons.join(' · ')}</p></div>}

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
            <p className="font-medium">{alternativeReasons.length ? 'Why consider this building' : 'Why this building matches'}</p>
            <p className="text-muted-foreground">{reasons.join(" · ")}</p>
            {unknowns && unknowns.length ? (
              <details open className="text-xs text-concern">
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
}

/**
 * Real-data mode: AI matches grouped by building, one card per building. The card highlights the
 * matching units and explains the best match. Alternatives stay labeled as not full matches.
 */
export function BuildingMatchCards({ matches }: { matches: BuildingMatchInput[] }) {
  const groups = groupUnitsByBuilding(matches.map((m) => m.unit));
  return (
    <div className="grid items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
      {groups.map((g) => {
        const ms = matches.filter((m) => buildingKeyOf(m.unit) === g.buildingId);
        const best = ms.reduce((a, b) => (b.score > a.score ? b : a));
        const alternative = (best.alternativeReasons ?? []).length > 0;
        return (
          <BuildingCard
            key={g.buildingId}
            group={g}
            score={best.score}
            reasons={alternative ? ["Relevant alternative · not a full match", ...(best.alternativeReasons ?? [])] : best.reasons}
            unknowns={best.unknowns}
            matchedUnitIds={ms.map((m) => m.unit.id)}
            alternativeReasons={best.alternativeReasons ?? []}
          />
        );
      })}
    </div>
  );
}
