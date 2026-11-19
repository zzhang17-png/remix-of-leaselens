import { ClientOnly, createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense, useMemo } from "react";
import { LayoutGrid, List as ListIcon } from "lucide-react";
import { units, REAL_DATA_ENABLED } from "@/lib/data";
import { filterDiscoverUnits, REAL_PRICE_LIMITS } from "@/lib/discover-filter";
import { DEFAULT_MAX_PRICE } from "@/lib/discover-state";
import { BuildingCard } from "@/components/BuildingCard";
import { buildingUnitCountLabel, groupUnitsByBuilding } from "@/lib/real-data/grouping";
import { computeCost, defaultAssumptions } from "@/lib/cost";
import { useStore } from "@/lib/store";
import { UnitCard } from "@/components/UnitCard";
import { ApartmentSearchEntry } from "@/components/ApartmentSearchEntry";
import { AmenityChecklist } from '@/components/AmenityChecklist';
import { amenityOptions } from '@/lib/discover-amenities';
import { useWorkspace } from "@/components/ApartmentWorkspace";
import { LOCATION_OPTIONS, DTLA_LOCATION } from '@/lib/locations';

import { Button, Field, Input, Pill, Select } from "@/components/ui";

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
  const { discover, patchDiscover } = useWorkspace();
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
    // Unit-level eligibility first (pure, shared with tests). Buildings are grouped from these units.
    const filtered = filterDiscoverUnits(
      units,
      { location: REAL_DATA_ENABLED ? location : '', maxPrice, priceBasis, q: '', beds, baths, minSize, pets, parking, amenities, moveIn },
      state.costAssumptions,
    );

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
      return score(b) - score(a);
    });
  }, [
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
    state.costAssumptions,
    priorities,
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
        <div className="grid gap-3 md:grid-cols-4">
          {REAL_DATA_ENABLED && <Field label="Neighborhood"><Select aria-label="Neighborhood" value={location === DTLA_LOCATION ? '' : location} onChange={e => patchDiscover({ location: e.target.value, q: '', selected: null })}><option value="">Any neighborhood</option>{LOCATION_OPTIONS.filter(area => area !== DTLA_LOCATION).map(area => <option key={area} value={area}>{area}</option>)}</Select></Field>}
          {REAL_DATA_ENABLED ? (
            <Field
              label={`Max ${priceBasis === "rent" ? "base rent" : "monthly total"}`}
              hint={maxPrice === null ? "No maximum" : `Up to $${maxPrice.toLocaleString("en-US")}`}
            >
              <Select
                value={maxPrice === null ? "none" : String(maxPrice)}
                onChange={(e) => setMaxPrice(e.target.value === "none" ? null : Number(e.target.value))}
              >
                <option value="none">No maximum</option>
                {REAL_PRICE_LIMITS.flatMap((v) => (v === null ? [] : [v])).map((v) => (
                  <option key={v} value={v}>
                    Up to ${v.toLocaleString("en-US")}
                  </option>
                ))}
              </Select>
            </Field>
          ) : (
            <Field
              label={`Max ${priceBasis === "rent" ? "base rent" : "monthly total"}`}
              hint={`$${maxPrice ?? 4000}`}
            >
              <input
                type="range"
                min={1800}
                max={4000}
                step={50}
                value={maxPrice ?? 4000}
                onChange={(e) => setMaxPrice(Number(e.target.value))}
                className="w-full accent-[var(--color-primary)]"
              />
            </Field>
          )}
          <Field label="Price basis" hint="Totals exclude concessions">
            <Select
              value={priceBasis}
              onChange={(e) => setPriceBasis(e.target.value as "rent" | "total")}
            >
              <option value="total">Estimated monthly total</option>
              <option value="rent">Base rent</option>
            </Select>
          </Field>
          <Field label="Move in by">
            <Input type="date" value={moveIn} onChange={(e) => setMoveIn(e.target.value)} />
          </Field>
          <Field label="Bedrooms">
            <Select aria-label="Bedrooms" value={beds} onChange={(e) => setBeds(e.target.value)}>
              <option value="any">Any</option>
              <option value="0">Studio</option>
              <option value="1">1</option>
              <option value="2">2</option>
              <option value="3">3</option>
              <option value="4">4</option>
              <option value="5+">5+</option>
            </Select>
          </Field>
          <Field label="Bathrooms">
            <Select aria-label="Bathrooms" value={baths} onChange={(e) => setBaths(e.target.value)}>
              <option value="any">Any</option>
              {[1, 1.5, 2, 2.5, 3, 4].map(value => <option key={value} value={String(value)}>{value}+</option>)}
            </Select>
          </Field>
          <Field label="Minimum size (sq ft)">
            <Input
              aria-label="Minimum size (sq ft)"
              type="number"
              min={0}
              step={1}
              placeholder="No minimum"
              value={minSize || ''}
              onChange={(e) => setMinSize(Number(e.target.value))}
            />
          </Field>
          <AmenityChecklist options={amenityOptions(units)} selected={amenities} onChange={setAmenities}/>
          <Field label="Pets">
            <Select aria-label="Pets" value={pets} onChange={(e) => setPets(e.target.value)}>
              <option value="any">No preference</option>
              <option value="cats">Cats allowed</option>
              <option value="dogs">Dogs allowed</option>
              <option value="both">Cats and dogs allowed</option>
              <option value="none">No pets allowed</option>
            </Select>
            <span className="mt-1 block text-xs text-muted-foreground">Species permissions are not verified in current listings.</span>
          </Field>
          <Field label="Parking">
            <Select aria-label="Parking" value={parking} onChange={(e) => setParking(e.target.value)}>
              <option value="any">No preference</option>
              <option value="required">Parking available</option>
              <option value="included">Included parking</option>
              <option value="assigned">Assigned parking</option>
              <option value="garage">Covered or garage parking</option>
              <option value="ev">EV charging</option>
            </Select>
            <span className="mt-1 block text-xs text-muted-foreground">Unlisted details are unknown. Garage or EV access does not confirm an included or assigned space.</span>
          </Field>
          <Field label="Sort by">
            <Select value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
              <option value="relevance">Preference relevance</option>
              <option value="cost">Lease-average cost</option>
              <option value="size">Size</option>
            </Select>
          </Field>
        </div>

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
          <Button size="sm" variant="ghost" onClick={resetAll}>
            Reset filters
          </Button>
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
