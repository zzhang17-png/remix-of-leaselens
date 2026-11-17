import type { Orientation, SunScenario, Unit } from "./types";

export const SEASONS = ["winter", "spring", "summer", "fall"] as const;

export const seasonInfo: Record<
  SunScenario["season"],
  { sunrise: number; sunset: number; peakAltitude: number; label: string }
> = {
  winter: { sunrise: 6.9, sunset: 16.9, peakAltitude: 34, label: "Winter (late Dec)" },
  spring: { sunrise: 6.2, sunset: 18.9, peakAltitude: 57, label: "Spring (late Mar)" },
  summer: { sunrise: 5.7, sunset: 20.1, peakAltitude: 80, label: "Summer (late Jun)" },
  fall: { sunrise: 6.6, sunset: 18.2, peakAltitude: 57, label: "Fall (late Sep)" },
};

const orientationAzimuth: Record<Orientation, number> = {
  north: 0,
  east: 90,
  south: 180,
  west: 270,
};

export interface SunState {
  aboveHorizon: boolean;
  altitude: number;
  azimuth: number;
  /** 0..1 how directly the sun faces the given wall */
  facing: number;
  /** 0..1 final intensity after obstruction and floor */
  intensity: number;
  obstructionBlocked: boolean;
  /** horizontal offset of the light pool, -1..1 relative to the window */
  drift: number;
  /** depth of the light pool into the room, 0..1 */
  depth: number;
}

export function computeSun(scenario: SunScenario, wall: Orientation): SunState {
  const s = seasonInfo[scenario.season];
  const dayLength = s.sunset - s.sunrise;
  const t = (scenario.time - s.sunrise) / dayLength; // 0..1 across the day
  const aboveHorizon = t > 0 && t < 1;

  const altitude = aboveHorizon ? Math.sin(t * Math.PI) * s.peakAltitude : 0;
  // azimuth sweeps roughly east (90) -> south (180) -> west (270)
  const azimuth = 90 + t * 180;

  const wallAz = orientationAzimuth[wall];
  let delta = Math.abs(azimuth - wallAz);
  if (delta > 180) delta = 360 - delta;
  const facing = aboveHorizon ? Math.max(0, Math.cos((delta * Math.PI) / 180)) : 0;

  // obstruction: a nearby building blocks low sun; higher floors clear it
  const clearance = scenario.floor * 6; // ~6 units of height per floor
  const blockedAltitude = scenario.obstructed
    ? Math.max(0, 42 - clearance * 0.9)
    : 0;
  const obstructionBlocked = aboveHorizon && altitude < blockedAltitude && facing > 0;

  const altitudeFactor = Math.min(1, altitude / 45);
  const intensity = obstructionBlocked
    ? 0
    : Math.max(0, facing * (0.35 + 0.65 * altitudeFactor));

  // low sun reaches deeper into the room
  const depth = aboveHorizon ? Math.min(1, 0.25 + (1 - altitudeFactor) * 0.75) : 0;
  const drift = Math.max(-1, Math.min(1, (azimuth - wallAz) / 90));

  return {
    aboveHorizon,
    altitude,
    azimuth,
    facing,
    intensity,
    obstructionBlocked,
    drift,
    depth,
  };
}

/** Facts the simulation needs that this listing does not provide. Empty when the simulation can run. */
export function missingSunlightFacts(unit: Unit): string[] {
  return [
    unit.orientation === null ? "wall orientation" : null,
    unit.floor === null ? "floor number" : null,
    unit.obstructed === null ? "whether a nearby building obstructs the view" : null,
    unit.windows.length === 0 ? "window layout" : null,
  ].filter((x): x is string => x !== null);
}

/** Null when the listing lacks orientation, floor, or obstruction facts: the simulation cannot run honestly. */
export function scenarioFromUnit(unit: Unit): SunScenario | null {
  if (unit.orientation === null || unit.floor === null || unit.obstructed === null) return null;
  return {
    time: 10,
    season: "spring",
    orientation: unit.orientation,
    floor: unit.floor,
    obstructed: unit.obstructed,
    windowsOpenIds: unit.windows.map((w) => w.id),
    custom: false,
  };
}

export function describeSun(state: SunState): string {
  if (!state.aboveHorizon) return "No direct sunlight — after sunset";
  if (state.obstructionBlocked) return "Blocked by nearby building at this angle";
  if (state.intensity <= 0.05) return "Indirect light only";
  if (state.intensity < 0.35) return "Soft, glancing light";
  if (state.intensity < 0.7) return "Moderate direct light";
  return "Strong direct light";
}

export function formatTime(t: number): string {
  const h24 = Math.floor(t);
  const m = Math.round((t - h24) * 60);
  const suffix = h24 >= 12 ? "PM" : "AM";
  const h = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h}:${m.toString().padStart(2, "0")} ${suffix}`;
}

export const SUN_DISCLAIMER =
  "Estimated sunlight preview—not a guaranteed measurement.";
