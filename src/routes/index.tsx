import { ClientOnly, createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense, useMemo } from "react";
import { LayoutGrid, List as ListIcon } from "lucide-react";
import { units, REAL_DATA_ENABLED } from "@/lib/data";
import { personalizedSearch } from '@/lib/conversation-engine';
import { proximityResolutionSchema } from '@/lib/search-proximity';
import { DEFAULT_MAX_PRICE } from "@/lib/discover-state";
import { BuildingCard } from "@/components/BuildingCard";
import { buildingUnitCountLabel, groupUnitsByBuilding } from "@/lib/real-data/grouping";
import { computeCost, defaultAssumptions } from "@/lib/cost";
import { useStore } from "@/lib/store";
import { UnitCard } from "@/components/UnitCard";
import { ApartmentSearchEntry } from "@/components/ApartmentSearchEntry";
import { ApartmentFilters } from "@/components/ApartmentFilters";
import { useWorkspace } from "@/components/ApartmentWorkspace";

import { Button, Pill } from "@/components/ui";

const GoogleApartmentMap = lazy(() => import("@/components/GoogleApartmentMap").then(module => ({ default: module.GoogleApartmentMap })));

function MapLoading() {
  return <section className="overflow-hidden rounded-lg border border-border"><div className="grid h-[470px] place-items-center bg-secondary/40 text-sm text-muted-foreground" role="status">Loading Google Maps…</div></section>;
}

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Discover apartments — Lease Lens" },
      {
        name: "description",
        content:
          "Browse fictional Downtown Los Angeles apartments with estimated sunlight, true monthly cost, and a neighborhood map.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:title", content: "Discover apartments — Lease Lens" },
      {
        property: "og:description",
        content:
          "See the light. Know the cost. Find your fit. A demo apartment search for Downtown Los Angeles.",
      },
    ],
  }),
  component: Discover,
});

type Sort = "cost" | "size" | "relevance";

function Discover() {
  const { state } = useStore();
  const { discover, patchDiscover, chat } = useWorkspace();
  const {
    location,
    maxPrice,
    priceBasis,
    beds,
    baths,
    minSize,
    pets,
    parking,
    amenities,
    moveIn,
    sort,
    selected,
    view,
    listingLayout,
  } = discover;
  const setMaxPrice = (maxPrice: number | null) => patchDiscover({ maxPrice });
  const setPriceBasis = (priceBasis: "rent" | "total") => patchDiscover({ priceBasis });
  const setBeds = (beds: string) => patchDiscover({ beds });
  const setBaths = (baths: string) => patchDiscover({ baths });
  const setMinSize = (minSize: number) => patchDiscover({ minSize });
  const setPets = (pets: string) => patchDiscover({ pets });
  const setParking = (parking: string) => patchDiscover({ parking });
  const setAmenities = (amenities: string[]) => patchDiscover({ amenities });
  const setMoveIn = (moveIn: string) => patchDiscover({ moveIn });
  const setSort = (sort: Sort) => patchDiscover({ sort });
  const setSelected = (selected: string | null) => patchDiscover({ selected });
  const setView = (view: "list" | "map") => patchDiscover({ view });
  const setListingLayout = (listingLayout: "list" | "grid") => patchDiscover({ listingLayout });

  const priorities = state.preferences.priorities;

  const results = useMemo(() => {
    const tool = [...chat.messages].reverse().flatMap(m => m.parts).find(p => p.type === 'dynamic-tool' && p.toolName === 'search_apartments' && p.state === 'output-available');
    const resolution = tool?.type === 'dynamic-tool' && tool.output && typeof tool.output === 'object' ? proximityResolutionSchema.safeParse((tool.output as Record<string, unknown>)['proximityResolution']) : null;
    const filtered = personalizedSearch(units, chat.criteria, chat.preferences, state.costAssumptions, state.sunScenarios, resolution?.success ? resolution.data : null).matches.map(m => m.unit);


    const score = (u: (typeof units)[number]) => {
      const cost = computeCost(u.cost, state.costAssumptions[u.id] ?? defaultAssumptions);
      let s = 0;
      priorities.forEach((p, idx) => {
        const weight = 3 - idx;
        if (p === "cost") s += weight * (4000 - cost.leaseAverage) * 0.01;
        if (p === "light") s += weight * (u.obstructed ? 0 : 6);
        if (p === "quiet") s += weight * (u.noiseNote ? 0 : 6);
        if (p === "space" && u.sqft !== null) s += weight * (u.sqft / 120);
        if (p === "commute" && u.commuteMin !== null) s += weight * ((45 - u.commuteMin) / 5);
        if (p === "walkability") s += weight * u.pois.length;
        if (p === "pets") s += weight * (u.petPolicy === "unknown" ? 0 : 6);
        if (p === "amenities") s += weight * u.amenities.length;
      });
      return s;
    };

    return [...filtered].sort((a, b) => {
      if (sort === "cost")
        return (
          computeCost(a.cost, state.costAssumptions[a.id] ?? defaultAssumptions).leaseAverage -
          computeCost(b.cost, state.costAssumptions[b.id] ?? defaultAssumptions).leaseAverage
        );
      if (sort === "size") return (b.sqft ?? -1) - (a.sqft ?? -1);
      return filtered.indexOf(a) - filtered.indexOf(b);
    });
  }, [
    chat.criteria, chat.preferences, chat.messages,
    location, maxPrice, priceBasis, beds, baths, minSize, pets, parking, amenities, moveIn, sort, state.costAssumptions, priorities,
  ]);

  const chips = [
    (REAL_DATA_ENABLED ? maxPrice !== null : (maxPrice ?? 4000) < 4000)
      ? { label: `Up to $${(maxPrice ?? 4000).toLocaleString("en-US")}`, clear: () => setMaxPrice(DEFAULT_MAX_PRICE) }
      : null,
    beds !== "any" ? { label: `${beds} bd`, clear: () => setBeds("any") } : null,
    baths !== "any" ? { label: `${baths} ba`, clear: () => setBaths("any") } : null,
    minSize > 0 ? { label: `${minSize}+ sq ft`, clear: () => setMinSize(0) } : null,
    pets !== "any" ? { label: ({ cats: 'Cats allowed', dogs: 'Dogs allowed', both: 'Cats and dogs allowed', none: 'No pets allowed' } as Record<string, string>)[pets] ?? 'Pets allowed', clear: () => setPets("any") } : null,
    parking !== "any" ? { label: ({ required: 'Parking available', included: 'Included parking', assigned: 'Assigned parking', garage: 'Covered or garage parking', ev: 'EV charging' } as Record<string, string>)[parking] ?? 'Parking', clear: () => setParking("any") } : null,
    moveIn ? { label: `By ${moveIn}`, clear: () => setMoveIn("") } : null,
  ].filter(Boolean) as { label: string; clear: () => void }[];

  const resetAll = () => {
    patchDiscover({ location: '', q: '' });
    setMaxPrice(DEFAULT_MAX_PRICE);
    setBeds("any");
    setBaths("any");
    setMinSize(0);
    setPets("any");
    setParking("any");
    setAmenities([]);
    setMoveIn("");
  };

  // Real-data mode: group eligible (already filtered) units by building. Mock mode is unchanged.
  const buildingGroups = REAL_DATA_ENABLED ? groupUnitsByBuilding(results) : [];
  const resultCount = REAL_DATA_ENABLED ? buildingUnitCountLabel(buildingGroups.length, results.length) : `${results.length} ${results.length === 1 ? "unit" : "units"}`;
  return (
    <div className="space-y-6">
      <ApartmentSearchEntry />
      <h2 id="discover" className="text-xl font-semibold">Discover Apartments</h2>
      <details className="discover-filters border-y border-border py-3">
      <summary className="cursor-pointer text-sm font-medium">Filters & sorting · {resultCount}</summary>
      <section aria-label="Apartment filters" className="pt-4">
        <ApartmentFilters value={discover} onChange={patchDiscover} budgetConfirmed={chat.preferences.budgetConfirmed || chat.criteria.budget === null} onBudgetConfirm={() => chat.setPreferences({ ...chat.preferences, budgetConfirmed: true, pending: 'none' })}/>

        <div className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
          <div className="flex min-w-0 flex-wrap items-center gap-1.5">
            <span className="text-sm text-muted-foreground tnum">
              {results.length} of {units.length} units
            </span>
            {chips.map((c) => (
              <button key={c.label} onClick={c.clear} className="focus-visible:outline-none">
                <Pill tone="sage">{c.label} ✕</Pill>
              </button>
            ))}
          </div>

        </div>
      </section>
      </details>

      <div className="flex gap-2" role="group" aria-label="Results view">
        <Button
          size="md"
          variant={view === "list" ? "secondary" : "outline"}
          className="h-11 min-w-20 px-4 text-sm"
          aria-pressed={view === "list"}
          onClick={() => setView("list")}
        >
          List
        </Button>
        <Button
          size="md"
          variant={view === "map" ? "secondary" : "outline"}
          className="h-11 min-w-20 px-4 text-sm"
          aria-pressed={view === "map"}
          onClick={() => setView("map")}
        >
          Map
        </Button>
      </div>

      {view === "list" && results.length > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground" role="status">Showing {resultCount}</p>
          <div className="ml-auto flex gap-1 rounded-lg border border-border bg-card p-1" role="group" aria-label="Listing layout">
            <Button variant={listingLayout === "list" ? "secondary" : "ghost"} className="size-11 p-0" aria-label="Show compact list layout" aria-pressed={listingLayout === "list"} title="Compact list" onClick={() => setListingLayout("list")}><ListIcon className="size-5" /></Button>
            <Button variant={listingLayout === "grid" ? "secondary" : "ghost"} className="size-11 p-0" aria-label="Show grid layout" aria-pressed={listingLayout === "grid"} title="Grid" onClick={() => setListingLayout("grid")}><LayoutGrid className="size-5" /></Button>
          </div>
        </div>
      ) : null}

      <div aria-label="Apartment results" className="grid gap-5">
        <div className={view === "map" ? "hidden" : ""}>
          {results.length === 0 ? (
            <div className="surface p-8 text-center">
              <p className="font-medium">No units match these filters</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Try raising the price ceiling, clearing the amenity filter, or allowing unconfirmed
                pet policies.
              </p>
              <Button className="mt-4" size="sm" onClick={resetAll}>
                Reset filters
              </Button>
            </div>
          ) : REAL_DATA_ENABLED ? (
            <div className={listingLayout === "grid" ? "grid gap-4 sm:grid-cols-2 xl:grid-cols-3" : "grid gap-4"}>
              {buildingGroups.map((g) => (
                <BuildingCard
                  key={g.buildingId}
                  group={g}
                  layout={listingLayout}
                  showUnits
                  selected={g.units.some((u) => u.id === selected)}
                  onSelect={() => setSelected(g.representative.id)}
                />
              ))}
            </div>
          ) : (
            <div className={listingLayout === "grid" ? "grid gap-4 sm:grid-cols-2 xl:grid-cols-3" : "grid gap-4"}>
              {results.map((u) => (
                <UnitCard
                  key={u.id}
                  unit={u}
                  layout={listingLayout}
                  selected={selected === u.id}
                  onSelect={() => setSelected(u.id)}
                />
              ))}
            </div>
          )}
        </div>
        {view === "map" ? (
          <ClientOnly fallback={<MapLoading />}>
            <Suspense fallback={<MapLoading />}>
              <GoogleApartmentMap groups={REAL_DATA_ENABLED ? buildingGroups : groupUnitsByBuilding(results)} selectedId={selected} onSelect={setSelected} buildingMode={REAL_DATA_ENABLED} />
            </Suspense>
          </ClientOnly>
        ) : null}
      </div>
    </div>
  );
}
