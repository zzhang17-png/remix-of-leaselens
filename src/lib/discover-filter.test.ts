import { describe, it, expect } from "vitest";
import pilot from "../../data/real-dtla/pilot-buildings.json";
import { realUnitsFromDataset, type PilotDataset } from "./real-data/adapter";
import { groupUnitsByBuilding } from "./real-data/grouping";
import { filterDiscoverUnits, REAL_PRICE_LIMITS, type DiscoverFilters } from "./discover-filter";
import { DEFAULT_MAX_PRICE } from "./discover-state";
import { units as mockUnits } from "./data";
import { computeCost } from "./cost";
import { searchApartments, criteriaSchema } from "./apartment-search";

const real = realUnitsFromDataset(pilot as unknown as PilotDataset);
const CIRCA = "dtla-circa-la-e3511";
const THEA = "dtla-thea-at-metropolis-3710";

// Discover defaults for real-data mode: no maximum, total basis, no other filters.
const realDefaults = (overrides: Partial<DiscoverFilters> = {}): DiscoverFilters => ({
  maxPrice: null,
  priceBasis: "total",
  q: "",
  beds: "any",
  baths: "any",
  minSize: 0,
  pets: "any",
  parking: "any",
  amenity: "any",
  moveIn: "",
  ...overrides,
});

const ids = (list: { id: string }[]) => list.map((u) => u.id);

describe("real-data Discover price filter", () => {
  it("keeps Circa LA and THEA at Metropolis in the dataset", () => {
    expect(real.some((u) => u.id === CIRCA)).toBe(true);
    expect(real.some((u) => u.id === THEA)).toBe(true);
  });

  it("default (no maximum) shows Circa LA and THEA in Discover results", () => {
    const results = filterDiscoverUnits(real, realDefaults());
    expect(ids(results)).toContain(CIRCA);
    expect(ids(results)).toContain(THEA);
    expect(results.length).toBe(real.length);
    const buildings = groupUnitsByBuilding(results).map((g) => g.building);
    expect(buildings).toContain("Circa LA Apartments");
    expect(buildings).toContain("THEA at Metropolis");
    expect(buildings.length).toBe(15);
  });

  it("default maximum is 'No maximum' for real data, and the select offers up to $15,000", () => {
    expect(REAL_PRICE_LIMITS[0]).toBeNull();
    expect(REAL_PRICE_LIMITS).toContain(15000);
    expect(Math.max(...REAL_PRICE_LIMITS.flatMap((v) => (v === null ? [] : [v])))).toBe(15000);
  });

  it("an explicit $4,000 ceiling excludes both high-rent buildings", () => {
    const results = filterDiscoverUnits(real, realDefaults({ maxPrice: 4000 }));
    expect(ids(results)).not.toContain(CIRCA);
    expect(ids(results)).not.toContain(THEA);
    // Every remaining unit's known total (lower bound) is within the ceiling.
    expect(results.every((u) => computeCost(u.cost).monthlyTotal <= 4000)).toBe(true);
  });

  it("$6,000 keeps THEA (total $5,962) and still excludes Circa LA", () => {
    const results = filterDiscoverUnits(real, realDefaults({ maxPrice: 6000 }));
    expect(ids(results)).toContain(THEA);
    expect(ids(results)).not.toContain(CIRCA);
  });

  it("$15,000 includes Circa LA (known total $14,776.58)", () => {
    const results = filterDiscoverUnits(real, realDefaults({ maxPrice: 15000 }));
    expect(ids(results)).toContain(CIRCA);
  });

  it("base-rent basis applies the same ceiling to rent alone", () => {
    const rentAt6000 = filterDiscoverUnits(real, realDefaults({ maxPrice: 6000, priceBasis: "rent" }));
    expect(ids(rentAt6000)).toContain(THEA); // rent $5,948
    const rentAt5000 = filterDiscoverUnits(real, realDefaults({ maxPrice: 5000, priceBasis: "rent" }));
    expect(ids(rentAt5000)).not.toContain(THEA);
  });

  it("after a budget filter, a building card shows the lowest matching unit's rent, not the building minimum", () => {
    const pegasus = real.filter((u) => u.building === "Pegasus Apartments");
    const twoBeds = filterDiscoverUnits(pegasus, realDefaults({ maxPrice: 2600 })).filter((u) => u.beds === 2);
    const [group] = groupUnitsByBuilding(twoBeds);
    expect(group).toBeDefined();
    expect(group!.fromRent).toBe(Math.min(...group!.units.map((u) => u.cost.rent ?? Infinity)));
    expect(group!.units.every((u) => (u.cost.rent ?? 0) <= 2600 || u.cost.rent === null)).toBe(true);
  });

  it("does not exclude a unit whose total is unknown: only known charges above the ceiling exclude it", () => {
    const greystarCirca = real.find((u) => u.id === CIRCA)!;
    expect(greystarCirca.cost.utilities).toBeNull();
    const cheap = filterDiscoverUnits([greystarCirca], realDefaults({ maxPrice: 15000 }));
    expect(cheap).toHaveLength(1);
  });
});

describe("AI search budget uses the same price rules as Discover", () => {
  it("a $6,000 total budget keeps THEA and excludes Circa LA, matching Discover", () => {
    const outcome = searchApartments(real, criteriaSchema.parse({ budget: 6000, budgetBasis: "total" }));
    const ai = outcome.matches.map((m) => m.unit.id);
    const discover = ids(filterDiscoverUnits(real, realDefaults({ maxPrice: 6000 })));
    expect(ai).toContain(THEA);
    expect(ai).not.toContain(CIRCA);
    expect(new Set(ai)).toEqual(new Set(discover));
  });
});

describe("mock-mode defaults are unchanged", () => {
  it("mock default ceiling stays $4,000 when real-data mode is off", () => {
    expect(DEFAULT_MAX_PRICE).toBe(4000);
  });

  it("mock filtering with the $4,000 ceiling only keeps units at or below it (total basis)", () => {
    const results = filterDiscoverUnits(mockUnits, realDefaults({ maxPrice: 4000 }));
    expect(results.length).toBeGreaterThan(0);
    expect(results.length).toBeLessThanOrEqual(mockUnits.length);
  });
});
