import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo } from "react";
import { units } from "@/lib/data";
import { computeCost, defaultAssumptions } from "@/lib/cost";
import { useStore } from "@/lib/store";
import { DemoMap } from "@/components/DemoMap";
import { UnitCard } from "@/components/UnitCard";
import { ApartmentSearchEntry } from "@/components/ApartmentSearchEntry";
import { useWorkspace } from "@/components/ApartmentWorkspace";
import { ProblemSection } from "@/components/ProblemSection";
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
  const setMaxPrice = (maxPrice: number) => patchDiscover({ maxPrice });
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
    const filtered = units.filter((u) => {
      const cost = computeCost(u.cost, state.costAssumptions[u.id] ?? defaultAssumptions);
      const price = priceBasis === "rent" ? u.cost.rent : cost.monthlyTotal;
      if (price > maxPrice) return false;
      if (q && !`${u.building} ${u.unit} ${u.neighborhood}`.toLowerCase().includes(q.toLowerCase()))
        return false;
      if (beds !== "any" && String(u.beds) !== beds) return false;
      if (baths !== "any" && String(u.baths) !== baths) return false;
      if (u.sqft < minSize) return false;
      if (pets === "allowed" && u.petPolicy === "unknown") return false;
      if (parking === "required" && !u.parkingPolicy) return false;
      if (amenity !== "any" && !u.amenities.includes(amenity)) return false;
      if (moveIn) {
        const avail = new Date(u.availability.replace("Available ", "") + " 2026");
        if (!Number.isNaN(avail.valueOf()) && avail > new Date(moveIn)) return false;
      }
      return true;
    });

    const score = (u: (typeof units)[number]) => {
      const cost = computeCost(u.cost, state.costAssumptions[u.id] ?? defaultAssumptions);
      let s = 0;
      priorities.forEach((p, idx) => {
        const weight = 3 - idx;
        if (p === "cost") s += weight * (4000 - cost.leaseAverage) * 0.01;
        if (p === "light") s += weight * (u.obstructed ? 0 : 6);
        if (p === "quiet") s += weight * (u.noiseNote ? 0 : 6);
        if (p === "space") s += weight * (u.sqft / 120);
        if (p === "commute") s += weight * ((45 - u.commuteMin) / 5);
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
      if (sort === "size") return b.sqft - a.sqft;
      return score(b) - score(a);
    });
  }, [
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
    maxPrice < 4000 ? { label: `Up to $${maxPrice}`, clear: () => setMaxPrice(4000) } : null,
    beds !== "any" ? { label: `${beds} bd`, clear: () => setBeds("any") } : null,
    baths !== "any" ? { label: `${baths} ba`, clear: () => setBaths("any") } : null,
    minSize > 0 ? { label: `${minSize}+ sq ft`, clear: () => setMinSize(0) } : null,
    pets !== "any" ? { label: "Pets allowed", clear: () => setPets("any") } : null,
    parking !== "any" ? { label: "Parking", clear: () => setParking("any") } : null,
    amenity !== "any" ? { label: amenity, clear: () => setAmenity("any") } : null,
    moveIn ? { label: `By ${moveIn}`, clear: () => setMoveIn("") } : null,
  ].filter(Boolean) as { label: string; clear: () => void }[];

  const resetAll = () => {
    setQ("");
    setMaxPrice(4000);
    setBeds("any");
    setBaths("any");
    setMinSize(0);
    setPets("any");
    setParking("any");
    setAmenity("any");
    setMoveIn("");
  };

  return (
    <div className="space-y-6">
      <ProblemSection />
      <section
        id="discover"
        className="grid scroll-mt-24 gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]"
      >
        <div>
          <h1 className="text-3xl font-semibold text-balance sm:text-4xl">
            See the light. Know the cost. Find your fit.
          </h1>
          <p className="mt-2 max-w-xl text-muted-foreground">
            Three fictional Downtown Los Angeles rentals, with an estimated sunlight preview and the
            full monthly cost behind each listing price. No account needed.
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <FeatureCard
            title="Sunlight Simulation"
            body="Move the time of day and see where light lands."
            cta="Try Sunlight Preview"
            to="juniper-512"
            section="sunlight"
          />
          <FeatureCard
            title="True Cost"
            body="Fees, credits and the payment after concessions end."
            cta="Explore True Cost"
            to="solana-804"
            section="cost"
          />
        </div>
      </section>

      <ApartmentSearchEntry />

      <section aria-label="Apartment filters" className="surface p-4">
        <div className="grid gap-3 md:grid-cols-4">
          <Field label="Location or building">
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Historic Core…" />
          </Field>
          <Field
            label={`Max ${priceBasis === "rent" ? "base rent" : "monthly total"}`}
            hint={`$${maxPrice}`}
          >
            <input
              type="range"
              min={1800}
              max={4000}
              step={50}
              value={maxPrice}
              onChange={(e) => setMaxPrice(Number(e.target.value))}
              className="w-full accent-[var(--color-primary)]"
            />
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
          <Field label="Bedrooms">
            <Select value={beds} onChange={(e) => setBeds(e.target.value)}>
              <option value="any">Any</option>
              <option value="0">Studio</option>
              <option value="1">1</option>
              <option value="2">2</option>
            </Select>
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
          <Field label="Pets">
            <Select value={pets} onChange={(e) => setPets(e.target.value)}>
              <option value="any">Any</option>
              <option value="allowed">Confirmed pet-friendly</option>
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

      <div className="flex gap-2 lg:hidden">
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

      <div aria-label="Apartment results" className="grid gap-5 lg:grid-cols-[55%_1fr]">
        <div className={view === "map" ? "hidden lg:block" : ""}>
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
          ) : (
            <div className="grid gap-4">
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
        <div className={view === "list" ? "hidden lg:block" : ""}>
          <div className="lg:sticky lg:top-24">
            <DemoMap visible={results} selectedId={selected} onSelect={setSelected} />
          </div>
        </div>
      </div>
    </div>
  );
}

function FeatureCard({
  title,
  body,
  cta,
  to,
  section,
}: {
  title: string;
  body: string;
  cta: string;
  to: string;
  section: "sunlight" | "cost";
}) {
  return (
    <div className="surface flex flex-col justify-between gap-3 p-4">
      <div>
        <p className="font-semibold">{title}</p>
        <p className="mt-1 text-sm text-muted-foreground">{body}</p>
      </div>
      <Link
        to="/unit/$unitId"
        params={{ unitId: to }}
        search={{ section }}
        className="inline-flex h-9 w-fit items-center rounded-xl bg-primary px-3 text-sm font-medium text-primary-foreground hover:bg-primary/90"
      >
        {cta}
      </Link>
    </div>
  );
}
