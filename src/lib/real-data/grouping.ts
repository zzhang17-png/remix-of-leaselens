/**
 * Building-level grouping for real-data mode. Pure functions only.
 *
 * Eligibility is decided per unit by the existing search/filter logic. These helpers run AFTER that
 * step: they group the units that already passed, so a building appears only when at least one
 * eligible unit is in the list. Unit IDs and unit-level data are never changed.
 */
import type { Unit } from "../types";
import { minKnown } from "../cost";

export interface BuildingGroup {
  buildingId: string;
  building: string;
  neighborhood: string;
  address: string | null;
  officialUrl: string | null;
  photo: string;
  /** matching units of this building, in input order */
  units: Unit[];
  /** the unit with the lowest known rent among `units` (used for map markers and "From") */
  representative: Unit;
  /** lowest known base rent among `units`; null if none is listed */
  fromRent: number | null;
  /** distinct bedroom counts among `units`, ascending */
  bedTypes: number[];
  /** distinct bathroom counts among `units` (known values only), ascending */
  bathTypes: number[];
}

/** Buildings keep their stable buildingId; mock units (no buildingId) are their own building. */
export function buildingKeyOf(unit: Unit): string {
  return unit.buildingId ?? unit.id;
}

export function groupUnitsByBuilding(units: Unit[]): BuildingGroup[] {
  const order: string[] = [];
  const byKey = new Map<string, Unit[]>();
  for (const unit of units) {
    const key = buildingKeyOf(unit);
    const bucket = byKey.get(key);
    if (bucket) bucket.push(unit);
    else {
      byKey.set(key, [unit]);
      order.push(key);
    }
  }
  return order.map((key) => {
    const members = byKey.get(key) ?? [];
    const first = members[0]!;
    const withRent = members.filter((u) => u.cost.rent !== null);
    const representative = withRent.length
      ? withRent.reduce((a, b) => ((b.cost.rent ?? Infinity) < (a.cost.rent ?? Infinity) ? b : a))
      : first;
    return {
      buildingId: key,
      building: first.building,
      neighborhood: first.neighborhood,
      address: first.buildingAddress ?? null,
      officialUrl: first.officialUrl ?? null,
      photo: first.photo,
      units: members,
      representative,
      fromRent: minKnown(members.map((u) => u.cost.rent)),
      bedTypes: [...new Set(members.map((u) => u.beds))].sort((a, b) => a - b),
      bathTypes: [...new Set(members.flatMap((u) => (u.baths === null ? [] : [u.baths])))].sort((a, b) => a - b),
    };
  });
}

export function buildingUnitCountLabel(buildingCount: number, unitCount: number) {
  return `${buildingCount} ${buildingCount === 1 ? 'building' : 'buildings'} · ${unitCount} ${unitCount === 1 ? 'unit' : 'units'}`;
}

/** Human label for a bed/bath mix, e.g. "Studio · 1 bath", "1 bed · 1 bath". */
export function bedLabel(beds: number[]): string {
  return beds.map((b) => (b === 0 ? "Studio" : `${b} bed`)).join(", ");
}

export function bathLabel(baths: number[]): string {
  return baths.length ? baths.map((b) => `${b} bath`).join(", ") : "bath count not listed";
}
