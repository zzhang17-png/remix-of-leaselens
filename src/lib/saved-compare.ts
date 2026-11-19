import type { Unit } from './types';

/** Only existing units can enter the unit-level comparison matrix. */
export function savedCompareUnits(inventory: Unit[], savedIds: string[], savedBuildingIds: string[]): Unit[] {
  return inventory.filter(unit => savedIds.includes(unit.id) ||
    (unit.buildingId !== undefined && savedBuildingIds.includes(unit.buildingId)));
}

export function canCompareSelected(ids: string[]): boolean {
  return new Set(ids).size >= 2;
}