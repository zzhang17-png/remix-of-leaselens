import { describe, it, expect } from "vitest";
import pilot from "../../../data/real-dtla/pilot-buildings.json";
import { realUnitsFromDataset, type PilotDataset } from "./adapter";
import { groupUnitsByBuilding, bedLabel, bathLabel, buildingUnitCountLabel } from "./grouping";
import { units as mockUnits } from "../data";
import { searchApartments, criteriaSchema } from "../apartment-search";

const units = realUnitsFromDataset(pilot as unknown as PilotDataset);

describe("building grouping", () => {
  const groups = groupUnitsByBuilding(units);

  it("produces one group per building: 15 buildings from 66 units", () => {
    expect(groups.length).toBe(15);
    expect(groups.reduce((n, g) => n + g.units.length, 0)).toBe(66);
    expect(new Set(groups.map((g) => g.buildingId)).size).toBe(15);
    expect(buildingUnitCountLabel(groups.length, units.length)).toBe("15 buildings · 66 units");
  });

  it("uses singular building and unit labels for a filtered result", () => {
    expect(buildingUnitCountLabel(1, 1)).toBe("1 building · 1 unit");
  });

  it("keeps original unit IDs and unit data intact", () => {
    const ids = groups.flatMap((g) => g.units.map((u) => u.id));
    expect(ids).toEqual(units.map((u) => u.id));
    for (const g of groups) for (const u of g.units) expect(u.buildingId).toBe(g.buildingId);
  });

  it("lists all units of a building together", () => {
    const pegasus = groups.find((g) => g.building === "Pegasus Apartments")!;
    expect(pegasus.units).toHaveLength(20);
    expect(pegasus.units.every((u) => u.building === "Pegasus Apartments")).toBe(true);
  });

  it("uses the lowest known rent among the given units for 'From'", () => {
    const pegasus = groups.find((g) => g.building === "Pegasus Apartments")!;
    expect(pegasus.fromRent).toBe(Math.min(...pegasus.units.map((u) => u.cost.rent ?? Infinity)));
    expect(pegasus.representative.cost.rent).toBe(pegasus.fromRent);
  });

  it("'From' follows only the matching subset when the list is filtered", () => {
    const pegasus = units.filter((u) => u.building === "Pegasus Apartments");
    const cheapestStudio = pegasus.find((u) => u.beds === 0)!;
    const onlyTwoBed = pegasus.filter((u) => u.beds === 2);
    const [group] = groupUnitsByBuilding(onlyTwoBed);
    expect(group!.fromRent).toBe(Math.min(...onlyTwoBed.map((u) => u.cost.rent ?? Infinity)));
    expect(group!.fromRent).toBeGreaterThan(cheapestStudio.cost.rent ?? 0);
  });

  it("reports distinct bed and bath types", () => {
    const circa = groups.find((g) => g.building === "Circa LA Apartments")!;
    expect(circa.bedTypes).toEqual([3]);
    expect(circa.bathTypes).toEqual([]);
    expect(bathLabel(circa.bathTypes)).toBe("bath count not listed");
    expect(bedLabel([0, 1, 2])).toBe("Studio, 1 bed, 2 bed");
  });

  it("treats each mock unit as its own building (mock mode is unchanged)", () => {
    const mockGroups = groupUnitsByBuilding(mockUnits);
    expect(mockGroups.length).toBe(mockUnits.length);
  });

  it("filters per unit first, then shows a building only when an eligible unit matches", () => {
    const outcome = searchApartments(units, criteriaSchema.parse({ beds: 0 }));
    const matchingUnits = outcome.matches.map((m) => m.unit);
    const matchingGroups = groupUnitsByBuilding(matchingUnits);
    const buildingsWithStudios = new Set(units.filter((u) => u.beds === 0).map((u) => u.buildingId));
    expect(new Set(matchingGroups.map((g) => g.buildingId))).toEqual(buildingsWithStudios);
    for (const g of matchingGroups) {
      expect(g.units.every((u) => u.beds === 0)).toBe(true);
      expect(g.fromRent).toBe(Math.min(...g.units.map((u) => u.cost.rent ?? Infinity)));
    }
  });
});
