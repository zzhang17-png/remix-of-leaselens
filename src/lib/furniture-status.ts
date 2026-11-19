import type { FurnitureStatus, Unit } from './types';
/** Never infer furniture inclusion from photographs or a furniture-planning tool. */
export function furnitureStatus(unit: Pick<Unit, 'furnitureStatus'>): FurnitureStatus {
  return unit.furnitureStatus ?? 'Not Specified';
}