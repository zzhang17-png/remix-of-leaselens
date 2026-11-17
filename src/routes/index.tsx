import { createFileRoute } from "@tanstack/react-router";
import { useMemo } from "react";
import { units, REAL_DATA_ENABLED } from "@/lib/data";
import { filterDiscoverUnits, REAL_PRICE_LIMITS } from "@/lib/discover-filter";
import { discoverSuggestions, listingUncertainties } from "@/lib/search-guidance";
import { DEFAULT_MAX_PRICE } from "@/lib/discover-state";
import { BuildingCard } from "@/components/BuildingCard";
import { groupUnitsByBuilding } from "@/lib/real-data/grouping";
import { computeCost, defaultAssumptions } from "@/lib/cost";
import { useStore } from "@/lib/store";
import { DemoMap } from "@/components/DemoMap";
import { UnitCard } from "@/components/UnitCard";
import { ApartmentSearchEntry } from "@/components/ApartmentSearchEntry";
import { useWorkspace } from "@/components/ApartmentWorkspace";
import { LOCATION_OPTIONS, DTLA_LOCATION } from '@/lib/locations';

import { Button, Field, Input, Pill, Select } from "@/components/ui";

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
    q,
    maxPrice,
    priceBasis,
    beds,
    baths,
    minSize,
    pets,
    parking,
    amenity,
    moveIn,
    sort,
    selected,
    view,
  } = discover;
  const setQ = (q: string) => patchDiscover({ q });
  const setMaxPrice = (maxPrice: number | null) => patchDiscover({ maxPrice });
  const setPriceBasis = (priceBasis: "rent" | "total") => patchDiscover({ priceBasis });
  const setBeds = (beds: string) => patchDiscover({ beds });
  const setBaths = (baths: string) => patchDiscover({ baths });
  const setMinSize = (minSize: number) => patchDiscover({ minSize });
  const setPets = (pets: string) => patchDiscover({ pets });
  const setParking = (parking: string) => patchDiscover({ parking });
  const setAmenity = (amenity: string) => patchDiscover({ amenity });
  const setMoveIn = (moveIn: string) => patchDiscover({ moveIn });
  const setSort = (sort: Sort) => patchDiscover({ sort });
  const setSelected = (selected: string | null) => patchDiscover({ selected });
  const setView = (view: "list" | "map") => patchDiscover({ view });

  const priorities = state.preferences.priorities;

  const results = useMemo(() => {
    // Unit-level eligibility first (pure, shared with tests). Buildings are grouped from these units.
    const filtered = filterDiscoverUnits(
      units,
      { location: REAL_DATA_ENABLED ? location : '', maxPrice, priceBasis, q, beds, baths, minSize, pets, parking, amenity, moveIn },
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
    q,
    maxPrice,
    priceBasis,
    beds,
    baths,
    minSize,
    pets,
    parking,
    amenity,
    moveIn,
    sort,
    state.costAssumptions,
    priorities,
  ]);

  const chips = [
    q ? { label: `“${q}”`, clear: () => setQ("") } : null,
    (REAL_DATA_ENABLED ? maxPrice !== null : (maxPrice ?? 4000) < 4000)
      ? { label: `Up to $${(maxPrice ?? 4000).toLocaleString("en-US")}`, clear: () => setMaxPrice(DEFAULT_MAX_PRICE) }
      : null,
    beds !== "any" ? { label: `${beds} bd`, clear: () => setBeds("any") } : null,
    baths !== "any" ? { label: `${baths} ba`, clear: () => setBaths("any") } : null,
    minSize > 0 ? { label: `${minSize}+ sq ft`, clear: () => setMinSize(0) } : null,
    pets !== "any" ? { label: "Pets allowed", clear: () => setPets("any") } : null,
    parking !== "any" ? { label: "Parking", clear: () => setParking("any") } : null,
    amenity !== "any" ? { label: amenity, clear: () => setAmenity("any") } : null,
    moveIn ? { label: `By ${moveIn}`, clear: () => setMoveIn("") } : null,
  ].filter(Boolean) as { label: string; clear: () => void }[];

  const resetAll = () => {
    patchDiscover({ location: DTLA_LOCATION });
    setQ("");
    setMaxPrice(DEFAULT_MAX_PRICE);
    setBeds("any");
    setBaths("any");
    setMinSize(0);
    setPets("any");
    setParking("any");
    setAmenity("any");
    setMoveIn("");
  };

  // Real-data mode: group eligible (already filtered) units by building. Mock mode is unchanged.
  const activeFilters = { location: REAL_DATA_ENABLED ? location : '', maxPrice, priceBasis, q, beds, baths, minSize, pets, parking, amenity, moveIn };
  const suggestions = results.length ? [] : discoverSuggestions(units, activeFilters, state.costAssumptions);
  const matchReasons = [location && REAL_DATA_ENABLED ? `In ${location}` : '', beds !== 'any' ? `${beds === '0' ? 'Studio' : `${beds}-bedroom`} layout` : '', maxPrice !== null ? `Within $${maxPrice.toLocaleString('en-US')} on known ${priceBasis === 'rent' ? 'rent' : 'charges'}` : '', pets === 'allowed' ? 'Listed pet-friendly' : '', amenity !== 'any' ? amenity : ''].filter(Boolean);
  const buildingGroups = REAL_DATA_ENABLED ? groupUnitsByBuilding(results) : [];
  return (
    <div className="space-y-6">
      <ApartmentSearchEntry />
      <h2 id="discover" className="text-xl font-semibold">Discover Apartments</h2>
      <section className="discover-filters border-y border-border py-3">
      <h3 className="text-sm font-medium">Filters & sorting · {results.length} homes</h3>
      <section aria-label="Apartment filters" className="pt-4">
        <div className="grid gap-3 md:grid-cols-4">
          {REAL_DATA_ENABLED && <Field label="Location"><Select aria-label="Location" value={location} onChange={e => patchDiscover({ location: e.target.value, selected: null })}>{LOCATION_OPTIONS.map(area => <option key={area} value={area}>{area}</option>)}</Select></Field>}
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
          <Field label="Bedrooms">
            <Select value={beds} onChange={(e) => setBeds(e.target.value)}>
              <option value="any">Any</option>
              <option value="0">Studio</option>
              <option value="1">1</option>
              <option value="2">2</option>
            </Select>
          </Field>
          <Field label="Pets">
            <Select value={pets} onChange={(e) => setPets(e.target.value)}>
              <option value="any">Any</option>
              <option value="allowed">Confirmed pet-friendly</option>
            </Select>
          </Field>
        </div>
        <details className="mt-3"><summary className="cursor-pointer text-sm font-medium">More filters & sorting</summary><div className="mt-3 grid gap-3 md:grid-cols-4">
          <Field label="Location or building" >
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Historic Core…" />
          </Field>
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
          <Field label="Bathrooms">
            <Select value={baths} onChange={(e) => setBaths(e.target.value)}>
              <option value="any">Any</option>
              <option value="1">1</option>
              <option value="2">2</option>
            </Select>
          </Field>
          <Field label="Minimum size" hint={`${minSize} sq ft`}>
            <input
              type="range"
              min={0}
              max={900}
              step={20}
              value={minSize}
              onChange={(e) => setMinSize(Number(e.target.value))}
              className="w-full accent-[var(--color-primary)]"
            />
          </Field>
          <Field label="Amenity">
            <Select value={amenity} onChange={(e) => setAmenity(e.target.value)}>
              <option value="any">Any</option>
              {[...new Set(units.flatMap((u) => u.amenities))].map((a) => (
                <option key={a}>{a}</option>
              ))}
            </Select>
          </Field>
          <Field label="Parking">
            <Select value={parking} onChange={(e) => setParking(e.target.value)}>
              <option value="any">Any</option>
              <option value="required">Parking available</option>
            </Select>
          </Field>
          <Field label="Sort by">
            <Select value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
              <option value="relevance">Preference relevance</option>
              <option value="cost">Lease-average cost</option>
              <option value="size">Size</option>
            </Select>
          </Field>
        </div>
        </details>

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
      </section>

      <div className="flex gap-2">
        <Button
          size="sm"
          variant={view === "list" ? "secondary" : "outline"}
          onClick={() => setView("list")}
        >
          List
        </Button>
        <Button
          size="sm"
          variant={view === "map" ? "secondary" : "outline"}
          onClick={() => setView("map")}
        >
          Map
        </Button>
      </div>

      <div aria-label="Apartment results" className="grid gap-5">
        <div className={view === "map" ? "hidden" : ""}>
          {results.length === 0 ? (
            <div className="border-y border-border py-8">
              <p className="font-medium">No units match these filters</p>
              <p className="mt-1 text-sm text-muted-foreground">
                No requirements were changed. Try adjusting one preference below; all other filters stay in place.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">{suggestions.map(suggestion => <Button key={suggestion.label} variant="outline" size="sm" className="h-auto whitespace-normal py-2" onClick={() => patchDiscover({ ...suggestion.patch, selected: null })}>{suggestion.label} · {suggestion.count} homes</Button>)}</div>
              {!suggestions.length && <p className="mt-3 text-sm text-concern">Several preferences may conflict. Review location, budget, bedrooms, pets and required amenities together.</p>}
              <Button className="mt-4" size="sm" onClick={resetAll}>
                Reset filters
              </Button>
            </div>
          ) : REAL_DATA_ENABLED ? (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {buildingGroups.map((g) => (
                <BuildingCard
                  key={g.buildingId}
                  group={g}
                  reasons={matchReasons.length ? matchReasons : ['Matches your current browsing filters']}
                  unknowns={[...new Set(g.units.flatMap(listingUncertainties))]}
                  selected={g.units.some((u) => u.id === selected)}
                  onSelect={() => setSelected(g.representative.id)}
                />
              ))}
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {results.map((u) => (
                <UnitCard
                  key={u.id}
                  unit={u}
                  selected={selected === u.id}
                  onSelect={() => setSelected(u.id)}
                />
              ))}
            </div>
          )}
        </div>
        <div className={view === "list" ? "hidden" : ""}>
          <div>
            <DemoMap visible={REAL_DATA_ENABLED ? buildingGroups.map((g) => g.representative) : results} selectedId={selected} onSelect={setSelected} zoom={discover.mapZoom} onZoom={(mapZoom)=>patchDiscover({mapZoom})} buildingMode={REAL_DATA_ENABLED} />
          </div>
        </div>
      </div>
    </div>
  );
}
