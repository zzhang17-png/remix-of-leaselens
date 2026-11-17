import type { FurnitureStatus, Unit } from "@/lib/types";

export function furnitureStatus(unit: Pick<Unit, "furnitureStatus">): FurnitureStatus {
  return unit.furnitureStatus ?? "Not Specified";
}