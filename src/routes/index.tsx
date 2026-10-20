import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useRef, useState } from "react";
import { units } from "@/lib/data";
import { emptyCriteria, searchApartments, type SearchCriteria } from "@/lib/apartment-search";
import { useApartmentChat } from "@/lib/use-apartment-chat";
import { ApartmentAssistant } from "@/components/ApartmentAssistant";
import { useStore } from "@/lib/store";
import { DemoMap } from "@/components/DemoMap";
import { UnitCard } from "@/components/UnitCard";
import { ProblemSection } from "@/components/ProblemSection";
import { Button, Field, Input, Pill, Select } from "@/components/ui";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Discover apartments — Lease Lens" },
      {
        name: "description",
        content:
          "Search fictional Downtown Los Angeles apartments conversationally or with manual filters, with transparent costs, sunlight simulations, and a shared neighborhood map.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:title", content: "Discover apartments — Lease Lens" },
      {
        property: "og:description",
        content:
          "Find a home that actually fits your life. A demo apartment search for Downtown Los Angeles.",
      },
    ],
  }),
  component: Discover,
});

type Sort = "cost" | "size" | "relevance";

function Discover() {
  const { state } = useStore();
  const ids = useRef(units.map((u) => u.id));
  const chat = useApartmentChat(() => ids.current);
  const c = chat.criteria;
  const busy = chat.status === "submitted" || chat.status === "streaming";
  const patch = (value: Partial<SearchCriteria>) =>
    chat.setCriteria((current) => ({ ...current, ...value }));
  const q = c.location;
  const maxPrice = c.budget ?? 4000;
  const priceBasis = c.budgetBasis;
  const beds = c.beds === null ? "any" : String(c.beds);
  const baths = c.baths === null ? "any" : String(c.baths);
  const minSize = c.minSize;
  const pets = c.confirmedPetsOnly && c.pet !== "any" ? "allowed" : c.pet;
  const parking = c.parking ? "required" : "any";
  const amenity = c.amenities[0] ?? "any";
  const moveIn = c.moveIn;
  const sort = c.sort;
  const setQ = (location: string) => patch({ location });
  const setMaxPrice = (budget: number) => patch({ budget });
  const setPriceBasis = (budgetBasis: SearchCriteria["budgetBasis"]) => patch({ budgetBasis });
  const setBeds = (value: string) => patch({ beds: value === "any" ? null : Number(value) });
  const setBaths = (value: string) => patch({ baths: value === "any" ? null : Number(value) });
  const setMinSize = (value: number) => patch({ minSize: value });
  const setPets = (value: string) =>
    patch({
      pet:
        value === "cats"
          ? "cats"
          : value === "dogs"
            ? "dogs"
            : value === "any"
              ? "any"
              : "pet-friendly",
      confirmedPetsOnly: value === "allowed",
    });
  const setParking = (value: string) => patch({ parking: value !== "any" });
  const setAmenity = (value: string) => patch({ amenities: value === "any" ? [] : [value] });
  const setMoveIn = (value: string) => patch({ moveIn: value });
  const setSort = (value: Sort) => patch({ sort: value });
  const [selected, setSelected] = useState<string | null>(null);
  const [view, setView] = useState<"list" | "map">("list");
  const outcome = useMemo(
    () => searchApartments(units, c, state.costAssumptions, state.sunScenarios),
    [c, state.costAssumptions, state.sunScenarios],
  );
  const results = outcome.matches.map((match) => match.unit);
  ids.current = results.map((unit) => unit.id);
  const hasCriteria = JSON.stringify(c) !== JSON.stringify(emptyCriteria);

  const chips = [
    q ? { label: `“${q}”`, clear: () => setQ("") } : null,
    c.budget !== null
      ? { label: `Up to $${maxPrice}`, clear: () => patch({ budget: null }) }
      : null,
    beds !== "any" ? { label: `${beds} bd`, clear: () => setBeds("any") } : null,
    baths !== "any" ? { label: `${baths} ba`, clear: () => setBaths("any") } : null,
    minSize > 0 ? { label: `${minSize}+ sq ft`, clear: () => setMinSize(0) } : null,
    pets !== "any"
      ? {
          label: pets === "allowed" ? "Confirmed pet-friendly" : c.pet,
          clear: () => setPets("any"),
        }
      : null,
    parking !== "any" ? { label: "Parking", clear: () => setParking("any") } : null,
    amenity !== "any" ? { label: amenity, clear: () => setAmenity("any") } : null,
    moveIn ? { label: `By ${moveIn}`, clear: () => setMoveIn("") } : null,
  ].filter(Boolean) as { label: string; clear: () => void }[];

  const resetAll = () => chat.setCriteria(emptyCriteria);

  return (
    <div className="space-y-6">
      <ProblemSection />
      <section
        id="discover"
        className="grid scroll-mt-24 gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]"
      >
        <div>
          <h1 className="text-3xl font-semibold text-balance sm:text-4xl">
            Find a home that actually fits your life.
          </h1>
          <p className="mt-2 max-w-xl text-muted-foreground">
            Tell Lease Lens what you’re looking for, or browse with the filters below. Three
            fictional Downtown Los Angeles rentals, with sunlight simulations and estimated monthly
            costs.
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

      <section aria-label="AI apartment search" className="border-y border-border py-5">
        <ApartmentAssistant chat={chat} integrated />
      </section>

      <section aria-label="Apartment filters" className="surface p-4">
        <fieldset disabled={busy} className="min-w-0">
          <div className="grid gap-3 md:grid-cols-4">
            <Field label="Location or building">
              <Input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Historic Core…"
              />
            </Field>
            <Field
              label={`Max ${priceBasis === "rent" ? "base rent" : "monthly total"}`}
              hint={`$${maxPrice}`}
            >
              <input
                type="range"
                min={Math.min(1800, maxPrice)}
                max={Math.max(4000, maxPrice)}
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
                <option value="pet-friendly">Pet-friendly · include unverified</option>
                <option value="cats">Cats · include unverified</option>
                <option value="dogs">Dogs · include unverified</option>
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
                <Button
                  key={c.label}
                  onClick={c.clear}
                  size="sm"
                  variant="ghost"
                  className="h-auto p-0"
                >
                  <Pill tone="sage">{c.label} ✕</Pill>
                </Button>
              ))}
            </div>
            <Button size="sm" variant="ghost" onClick={resetAll}>
              Reset filters
            </Button>
          </div>
        </fieldset>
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
                  match={
                    hasCriteria
                      ? outcome.matches.find((match) => match.unit.id === u.id)
                      : undefined
                  }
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
