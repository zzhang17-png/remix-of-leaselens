import { describe, expect, it } from "vitest";
import { defaultDiscoverState, discoverStateSchema } from "./discover-state";
import { criteriaSchema, searchApartments } from "./apartment-search";
import { units } from "./data";

describe("independent discovery states", () => {
  it("retains selected property and zoom after map-state restoration", () => {
    const state = discoverStateSchema.parse({ view: "map", mapZoom: 2, selected: "solana-804" });
    const restored = discoverStateSchema.parse(JSON.parse(JSON.stringify(state)));
    expect(restored.mapZoom).toBe(2);
    expect(restored.selected).toBe("solana-804");
    expect(restored.view).toBe("map");
    expect(restored.listingLayout).toBe("grid");
  });

  it("preserves the chosen listing layout independently of results and filters", () => {
    const state = discoverStateSchema.parse({ listingLayout: "list", beds: "2", sort: "size" });
    expect(state.listingLayout).toBe("list");
    expect(state.beds).toBe("2");
    expect(state.sort).toBe("size");
  });
  it("preserves manual 2-bedroom $3,000 map criteria while AI searches 1-bedroom $2,500", () => {
    const manual = {
      ...defaultDiscoverState,
      beds: "2",
      maxPrice: 3000,
      view: "map" as const,
      selected: "juniper-512",
      sort: "size" as const,
    };
    const before = structuredClone(manual);
    const ai = criteriaSchema.parse({ beds: 1, budget: 2500 });
    expect(searchApartments(units.slice(0, 3), ai).matches.map((m) => m.unit.id)).toEqual(["olive-306"]);
    expect(manual).toEqual(before);
    expect(manual.beds).toBe("2");
    expect(manual.maxPrice).toBe(3000);
    expect(manual.view).toBe("map");
  });
  it("does not mutate stored cost assumptions when AI requests parking and pets", () => {
    const assumptions = { "juniper-512": { parkingOn: false, petOn: false, overrides: {} } };
    searchApartments(units, criteriaSchema.parse({ parking: true, pet: "cats" }), assumptions);
    expect(assumptions["juniper-512"]).toEqual({ parkingOn: false, petOn: false, overrides: {} });
  });
});
