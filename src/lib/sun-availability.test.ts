import { describe, it, expect } from "vitest";
import pilot from "../../data/real-dtla/pilot-buildings.json";
import { realUnitsFromDataset, type PilotDataset } from "./real-data/adapter";
import { missingSunlightFacts, scenarioFromUnit, computeSun } from "./sun";
import { units as mockUnits } from "./data";

const real = realUnitsFromDataset(pilot as unknown as PilotDataset);

describe("sunlight simulation availability", () => {
  it("mock mode: every demo unit has the facts and the full simulation runs", () => {
    for (const u of mockUnits) {
      expect(missingSunlightFacts(u)).toEqual([]);
      const scenario = scenarioFromUnit(u);
      expect(scenario).not.toBeNull();
      expect(Number.isFinite(computeSun(scenario!, scenario!.orientation).intensity)).toBe(true);
    }
  });

  it("real-data mode: no real unit gets a simulation scenario", () => {
    for (const u of real) expect(scenarioFromUnit(u)).toBeNull();
  });

  it("real-data mode: each unit lists exactly what is missing, never an invented value", () => {
    for (const u of real) {
      const missing = missingSunlightFacts(u);
      expect(missing).toContain("wall orientation");
      expect(missing).toContain("whether a nearby building obstructs the view");
      expect(missing).toContain("window layout");
      // The floor is listed only when the official listing does not give one.
      expect(missing.includes("floor number")).toBe(u.floor === null);
      expect(u.orientation).toBeNull();
      expect(u.obstructed).toBeNull();
      expect(u.windows).toEqual([]);
    }
  });
});
