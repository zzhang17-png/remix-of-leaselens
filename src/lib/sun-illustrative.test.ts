import { describe, it, expect } from "vitest";
import pilot from "../../data/real-dtla/pilot-buildings.json";
import { realUnitsFromDataset, type PilotDataset } from "./real-data/adapter";
import { ILLUSTRATIVE_NOTICE, illustrativeScenario, illustrativeSources, illustrativeUnit } from "./sun-illustrative";
import { computeSun, scenarioFromUnit } from "./sun";

const real = realUnitsFromDataset(pilot as unknown as PilotDataset);
const noFloor = real.find((u) => u.floor === null)!;
const withFloor = real.find((u) => u.floor !== null)!;

describe("Illustrative Simulation for real listings", () => {
  it("uses the exact notice text the product requires", () => {
    expect(ILLUSTRATIVE_NOTICE).toBe("Illustrative simulation — actual sunlight conditions for this unit are not verified.");
  });

  it("applies the user's assumptions to a unit with no listing facts", () => {
    const ill = illustrativeUnit(noFloor, { orientation: "east", obstructed: true, assumedFloor: 4 });
    expect(ill.orientation).toBe("east");
    expect(ill.obstructed).toBe(true);
    expect(ill.floor).toBe(4);
    expect(ill.windows).toHaveLength(1);
    expect(ill.windows[0]!.wall).toBe("east");
    expect(ill.windows[0]!.label).toMatch(/assumed/i);
  });

  it("keeps a verified listing floor and never replaces it with the assumed one", () => {
    const ill = illustrativeUnit(withFloor, { orientation: "west", obstructed: false, assumedFloor: 99 });
    expect(ill.floor).toBe(withFloor.floor);
    expect(illustrativeSources(withFloor).floor).toBe("listing");
    expect(illustrativeSources(noFloor).floor).toBe("assumed");
  });

  it("never writes assumptions back into the listing", () => {
    illustrativeUnit(noFloor, { orientation: "south", obstructed: true, assumedFloor: 7 });
    expect(noFloor.orientation).toBeNull();
    expect(noFloor.obstructed).toBeNull();
    expect(noFloor.windows).toEqual([]);
    expect(scenarioFromUnit(noFloor)).toBeNull();
  });

  it("runs the existing sun.ts engine: different wall choices give different light", () => {
    const east = illustrativeScenario(noFloor, { orientation: "east", obstructed: false, assumedFloor: 5 })!;
    const west = illustrativeScenario(noFloor, { orientation: "west", obstructed: false, assumedFloor: 5 })!;
    const morningEast = computeSun({ ...east, time: 9 }, east.orientation).intensity;
    const morningWest = computeSun({ ...west, time: 9 }, west.orientation).intensity;
    const afternoonWest = computeSun({ ...west, time: 16 }, west.orientation).intensity;
    expect(morningEast).toBeGreaterThan(morningWest);
    expect(afternoonWest).toBeGreaterThan(morningWest);
  });

  it("an obstruction assumption lowers the result (same wall, same floor)", () => {
    const open = illustrativeScenario(noFloor, { orientation: "south", obstructed: false, assumedFloor: 1 })!;
    const blocked = illustrativeScenario(noFloor, { orientation: "south", obstructed: true, assumedFloor: 1 })!;
    const openNoon = computeSun({ ...open, time: 12 }, open.orientation).intensity;
    const blockedNoon = computeSun({ ...blocked, time: 12 }, blocked.orientation).intensity;
    expect(blockedNoon).toBeLessThanOrEqual(openNoon);
  });
});
