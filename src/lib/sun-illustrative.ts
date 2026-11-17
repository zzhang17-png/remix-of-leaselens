/**
 * Illustrative Simulation for real listings whose official sunlight facts are missing.
 *
 * The user supplies the missing inputs (window wall, obstruction, and floor when the listing gives none).
 * Those values are ASSUMPTIONS. They are never written back to the listing, and they are labeled
 * wherever they appear. The calculation itself is the existing sun.ts engine, unchanged.
 */
import type { Orientation, Unit } from "./types";
import { scenarioFromUnit } from "./sun";

export const ILLUSTRATIVE_NOTICE = "Illustrative simulation — actual sunlight conditions for this unit are not verified.";

export interface IllustrativeAssumptions {
  /** the window wall the user chose (not a listing fact) */
  orientation: Orientation;
  /** true when the user says a nearby building blocks low sun (not a listing fact) */
  obstructed: boolean;
  /** used only when the listing gives no floor; a verified listing floor always wins */
  assumedFloor: number | null;
}

export interface IllustrativeSources {
  floor: "listing" | "assumed";
  orientation: "assumed";
  obstructed: "assumed";
  windows: "assumed";
}

/**
 * The unit with the assumed inputs applied, ready for the existing simulation. Verified listing values
 * (currently only `floor`, when present) are kept. Everything else comes from the user's assumptions.
 */
export function illustrativeUnit(unit: Unit, a: IllustrativeAssumptions): Unit {
  const floorFromListing = unit.floor !== null;
  const floor = floorFromListing ? unit.floor : a.assumedFloor;
  return {
    ...unit,
    floor,
    orientation: a.orientation,
    obstructed: a.obstructed,
    windows: [
      {
        id: `illustrative-${unit.id}-window`,
        label: `Assumed main window, ${a.orientation} wall`,
        wall: a.orientation,
        view: "Not verified",
      },
    ],
  };
}

export function illustrativeSources(unit: Unit): IllustrativeSources {
  return {
    floor: unit.floor !== null ? "listing" : "assumed",
    orientation: "assumed",
    obstructed: "assumed",
    windows: "assumed",
  };
}

/** A simulation scenario exists only once a floor is known (listing or assumed). */
export function illustrativeScenario(unit: Unit, a: IllustrativeAssumptions) {
  return scenarioFromUnit(illustrativeUnit(unit, a));
}
