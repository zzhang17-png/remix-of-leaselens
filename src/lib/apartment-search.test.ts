import { describe, it, expect } from "vitest";
import { criteriaSchema, searchApartments, lightOf } from "./apartment-search";
import type { Unit } from "./types";
import { units } from "./data";

const make = (id: string, patch: Partial<Unit> = {}): Unit => ({
  id,
  building: id,
  unit: "1",
  neighborhood: "Historic Core",
  beds: 1,
  baths: 1,
  sqft: 720,
  floor: 5,
  orientation: "east",
  obstructed: false,
  obstructionHeight: 0,
  availability: "Available Oct 15",
  offer: null,
  petPolicy: "Cats and dogs under 40 lb, 2 max",
  parkingPolicy: "Assigned garage space",
  amenities: ["Gym"],
  features: [],
  commuteMin: 15,
  photo: "",
  mapX: 0,
  mapY: 0,
  cost: {
    rent: 2450,
    leaseMonths: 12,
    requiredFees: 55,
    parking: 180,
    petRent: 50,
    utilities: 140,
    insurance: 15,
    credits: [],
    deposit: { refundable: 700, nonrefundable: 325 },
  },
  sunlightSummary: "Morning light",
  management: {
    owner: "Demo",
    manager: "Demo",
    scope: "Single-property operator",
    portfolio: 1,
    source: "Property-provided",
    date: "2026-08-01",
  },
  building_info: [],
  reviews: [],
  pois: [],
  noiseNote: null,
  windows: [{ id: "east", label: "East", wall: "east", view: "Open" }],
  ...patch,
});
describe("deterministic apartment requirements", () => {
  it("uses manually revised AI criteria for the same listing results", () => {
    const aiCriteria = criteriaSchema.parse({ location: "DTLA", beds: 1, budget: 2500 });
    expect(searchApartments(units.slice(0, 3), aiCriteria).matches.map((m) => m.unit.id)).toEqual([
      "olive-306",
    ]);
    const manualCriteria = { ...aiCriteria, budget: 2800 };
    expect(searchApartments(units.slice(0, 3), manualCriteria).matches).toHaveLength(3);
    expect(manualCriteria.beds).toBe(1);
    expect(searchApartments(units.slice(0, 3), criteriaSchema.parse({})).matches).toHaveLength(3);
  });
  it("excludes known all-in costs over $2,500 rather than checking only rent", () => {
    const result = searchApartments(
      [make("Juniper")],
      criteriaSchema.parse({ budget: 2500, beds: 1, location: "DTLA" }),
    );
    expect(result.matches).toHaveLength(0);
    expect(result.excluded[0]?.reasons).toContain(
      "$2,660 known monthly total exceeds $2,500 budget",
    );
  });
  it("uses rent only when a base-rent budget is explicitly requested", () => {
    expect(
      searchApartments(
        [make("Juniper")],
        criteriaSchema.parse({ budget: 2500, budgetBasis: "rent" }),
      ).matches,
    ).toHaveLength(1);
  });
  it("includes pet and parking fees in known monthly totals", () => {
    const result = searchApartments(
      [make("Juniper")],
      criteriaSchema.parse({ pet: "cats", parking: true, budget: 2800 }),
    );
    expect(result.matches).toHaveLength(0);
    expect(result.excluded[0]?.reasons).toContain(
      "$2,890 known monthly total exceeds $2,800 budget",
    );
  });
  it("excludes definitive pet violations", () => {
    expect(
      searchApartments(
        [make("CatsOnly", { petPolicy: "Cats only, 1 max" })],
        criteriaSchema.parse({ pet: "dogs" }),
      ).matches,
    ).toHaveLength(0);
  });
  it("marks unverified pet eligibility without inventing confirmation", () => {
    const result = searchApartments(
      [make("Unknown", { petPolicy: "unknown" })],
      criteriaSchema.parse({ pet: "cats" }),
    );
    expect(result.matches[0]?.unknowns).toContain(
      "Pet eligibility and restrictions need confirmation",
    );
  });
  it("excludes cats when a property definitively allows only dogs", () => {
    expect(
      searchApartments(
        [make("DogsOnly", { petPolicy: "Dogs only" })],
        criteriaSchema.parse({ pet: "cats" }),
      ).matches,
    ).toHaveLength(0);
  });
  it("excludes unverified eligibility when confirmed cats are a hard requirement", () => {
    expect(
      searchApartments(
        [make("Unknown", { petPolicy: "unknown" })],
        criteriaSchema.parse({ pet: "cats", confirmedPetsOnly: true }),
      ).matches,
    ).toHaveLength(0);
  });
  it("does not turn parking waitlists into guaranteed availability", () => {
    expect(
      searchApartments(
        [make("Waitlist", { parkingPolicy: "Garage waitlist" })],
        criteriaSchema.parse({ parking: true }),
      ).matches[0]?.unknowns,
    ).toContain("Parking is not guaranteed: Garage waitlist");
  });
  it("flags unknown fees rather than claiming an all-in confirmed total", () => {
    const unit = make("Unknown");
    unit.cost.petRent = "unknown";
    const match = searchApartments([unit], criteriaSchema.parse({ pet: "cats" })).matches[0];
    expect(match?.cost.incomplete).toBe(true);
    expect(match?.unknowns).toContain("Pet rent unknown; total may increase");
  });
  it("keeps bedroom counts hard requirements", () => {
    expect(
      searchApartments([make("Studio", { beds: 0 })], criteriaSchema.parse({ beds: 1 })).matches,
    ).toHaveLength(0);
  });
  it("ranks afternoon light using the existing simulation", () => {
    const source = [make("East"), make("West", { orientation: "west" })];
    const result = searchApartments(source, criteriaSchema.parse({ sunlight: "afternoon" }));
    expect(lightOf(source[1] ?? make("Fallback"))!.afternoon).toBeGreaterThan(
      lightOf(source[0] ?? make("Fallback"))!.afternoon,
    );
    expect(result.matches[0]?.unit.id).toBe("West");
  });
  it("keeps yearless demo availability uncertain", () => {
    expect(
      searchApartments([make("Demo")], criteriaSchema.parse({ moveIn: "2026-11-01" })).matches[0]
        ?.unknowns,
    ).toContain("Move-in timing unverified: Available Oct 15 (year not specified)");
  });
  it("produces repeatable scores and reflects budget refinements", () => {
    const source = [make("Juniper")];
    expect(searchApartments(source, criteriaSchema.parse({ budget: 2600 })).matches).toHaveLength(
      0,
    );
    const c = criteriaSchema.parse({ budget: 2800 });
    expect(searchApartments(source, c).matches[0]?.score).toBe(100);
    expect(searchApartments(source, c).matches[0]?.score).toBe(
      searchApartments(source, c).matches[0]?.score,
    );
  });
});
