import { describe, it, expect } from "vitest";
import pilot from "../../../data/real-dtla/pilot-buildings.json";
import { realUnitsFromDataset, toMapPercent, unitsFromBuilding, type PilotDataset } from "./adapter";
import { coverImageFor } from "./cover-images";
import { computeCost } from "../cost";
import { searchApartments, criteriaSchema } from "../apartment-search";
import { personalizedSearch, emptyConversation } from "../conversation-engine";

const dataset = pilot as unknown as PilotDataset;
const units = realUnitsFromDataset(dataset);
const byBuilding = (name: string) => units.filter((u) => u.building === name);

describe("real DTLA adapter", () => {
  it("produces only unit-level, market-rate listings", () => {
    expect(units.length).toBe(66);
    expect(units.every((u) => u.dataSource === "official")).toBe(true);
  });

  it("excludes buildings with no unit-level rows (floor-plan starts only)", () => {
    expect(byBuilding("South Park by Windsor")).toHaveLength(0);
    expect(byBuilding("Olympic by Windsor")).toHaveLength(0);
    expect(byBuilding("Renaissance Tower by Windsor")).toHaveLength(0);
  });

  it("excludes income-restricted units (Sakura $1,077 studios)", () => {
    const sakura = byBuilding("Sakura Crossing Apartments");
    expect(sakura.length).toBe(7);
    expect(sakura.some((u) => u.cost.rent === 1077)).toBe(false);
  });

  it("excludes buildings with an unresolved income-restriction program (Hikari)", () => {
    expect(byBuilding("Hikari Apartments")).toHaveLength(0);
  });

  it("keeps unknown facts null and never fills them", () => {
    for (const u of units) {
      expect(u.orientation).toBeNull();
      expect(u.obstructed).toBeNull();
      expect(u.commuteMin).toBeNull();
      expect(u.management).toBeNull();
      expect(u.cost.utilities).toBeNull();
      expect(u.cost.insurance).toBeNull();
      expect(u.cost.deposit).toEqual({ refundable: null, nonrefundable: null });
      expect(u.sunlightSummary).toBe("Not measured for this listing");
      expect(u.reviews).toEqual([]);
      expect(u.pois).toEqual([]);
      expect(u.windows).toEqual([]);
    }
  });

  it("uses null square footage where the source lists none (Greystar)", () => {
    const circa = byBuilding("Circa LA Apartments");
    expect(circa).toHaveLength(1);
    expect(circa[0]!.sqft).toBeNull();
    expect(circa[0]!.cost.rent).toBe(14726);
    expect(circa[0]!.cost.requiredFees).toBe(50.58);
  });

  it("keeps the price basis attached to each listing", () => {
    const eden = byBuilding("The Eden")[0]!;
    expect(eden.priceBasis).toContain("Total monthly leasing price");
    const ava = byBuilding("AVA Arts District")[0]!;
    expect(ava.priceBasis).toContain("Base rent for new move-ins");
  });

  it("marks every real monthly total as incomplete (utilities, insurance, deposits unknown)", () => {
    for (const u of units) {
      const c = computeCost(u.cost);
      expect(c.incomplete).toBe(true);
      expect(c.unknowns).toContain("Utilities");
      expect(c.unknowns).toContain("Insurance");
    }
  });

  it("links every real listing to its official property website", () => {
    for (const u of units) {
      expect(u.officialUrl).toMatch(/^https:\/\//);
    }
  });

  it("uses each building's approved cover, or the neutral placeholder when none is approved", () => {
    for (const u of units) {
      const cover = coverImageFor(u.buildingId!);
      expect(u.photo).toBe(cover ? cover.src : "/apartments/placeholder.svg");
      expect(u.photos).toEqual([]);
    }
  });

  it("never gives two buildings the same photo file", () => {
    const byPhoto = new Map<string, string>();
    for (const u of units) {
      if (!u.photo.startsWith("/apartments/real/")) continue;
      const owner = byPhoto.get(u.photo);
      if (owner) expect(owner).toBe(u.buildingId);
      byPhoto.set(u.photo, u.buildingId!);
    }
  });

  it("places every real building inside the map bounds", () => {
    for (const u of units) {
      expect(u.mapX).toBeGreaterThanOrEqual(0);
      expect(u.mapX).toBeLessThanOrEqual(100);
      expect(u.mapY).toBeGreaterThanOrEqual(0);
      expect(u.mapY).toBeLessThanOrEqual(100);
    }
  });

  it("maps coordinates deterministically", () => {
    expect(toMapPercent(34.03, -118.27)).toEqual({ mapX: 0, mapY: 100 });
    expect(toMapPercent(34.07, -118.225)).toEqual({ mapX: 100, mapY: 0 });
  });

  it("gives unique IDs that do not collide with mock IDs", () => {
    const ids = units.map((u) => u.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.every((id) => id.startsWith("dtla-"))).toBe(true);
  });

  it("builds from a single building without throwing", () => {
    const building = dataset.buildings.find((b) => b.name === "Garey Building")!;
    expect(unitsFromBuilding(building)).toHaveLength(1);
  });

  it("works with the existing search: unknown sunlight and commute are unknowns, not violations", () => {
    const criteria = criteriaSchema.parse({ sunlight: "afternoon", commuteMax: 30, priorities: ["commute", "light"] });
    const outcome = searchApartments(units, criteria);
    expect(outcome.matches.length + outcome.excluded.length).toBe(units.length);
    const match = outcome.matches[0];
    expect(match).toBeDefined();
    expect(match!.unknowns.join(" ")).toMatch(/Sunlight not measured|Commute/);
  });

  it("feeds AI-style personalized recommendations without invented commute or light values", () => {
    const criteria = criteriaSchema.parse({ priorities: ["cost", "light", "space"], sunlight: "morning" });
    const out = personalizedSearch(units, criteria, emptyConversation);
    expect(out.matches.length).toBeGreaterThan(0);
    for (const m of out.matches) {
      expect(Number.isFinite(m.score)).toBe(true);
      expect(m.score).toBeGreaterThanOrEqual(0);
      expect(m.unknowns.join(" ")).toMatch(/Sunlight not measured/);
    }
  });
});

describe("AvalonBay struck-through specials", () => {
  it("uses the current offered rent ($2,070, bold on the page), not the struck original ($2,220)", () => {
    const ava = units.find((u) => u.unit === "001-246")!;
    expect(ava.cost.rent).toBe(2070);
    expect(ava.cost.rent).not.toBe(2220);
    expect(ava.offer).toContain("$2,070/mo base rent (originally $2,220)");
  });

  it("keeps other AvalonBay listings at their listed base rent", () => {
    const ava = units.find((u) => u.unit === "001-758")!;
    expect(ava.cost.rent).toBe(2420);
    expect(ava.offer).toBeNull();
  });
});
