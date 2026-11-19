/**
 * Pure Discover filtering. Eligibility is decided per UNIT first; callers group the surviving units
 * by building. Budget checks use the known lower bound of a total (a partial total can exclude a unit
 * only when even its known charges exceed the ceiling).
 */
import { computeCost, defaultAssumptions } from "./cost";
import type { CostAssumptions, Unit } from "./types";
import { matchesLocation } from './locations';
import { discoverAmenityEvidence } from './discover-amenities';
import { petPermission, parkingPermission } from './discover-policies';

export interface DiscoverFilters {
  location?: string;
  /** null = no maximum */
  maxPrice: number | null;
  priceBasis: "rent" | "total";
  q: string;
  beds: string;
  baths: string;
  minSize: number;
  pets: string;
  parking: string;
  amenity?: string;
  amenities?: string[];
  moveIn: string;
}

/** Real-data mode: "No maximum" by default; the select offers up to $15,000 or no limit. */
export const REAL_PRICE_LIMITS: (number | null)[] = [null, 2000, 2500, 3000, 3500, 4000, 5000, 6000, 8000, 10000, 15000];

export function filterDiscoverUnits(
  source: Unit[],
  f: DiscoverFilters,
  costAssumptions: Record<string, CostAssumptions> = {},
): Unit[] {
  return source.filter((u) => {
    const cost = computeCost(u.cost, costAssumptions[u.id] ?? defaultAssumptions);
    const price = f.priceBasis === "rent" ? u.cost.rent : cost.monthlyTotal;
    if (f.maxPrice !== null && price !== null && price > f.maxPrice) return false;
    if (!matchesLocation(u, f.location ?? '')) return false;
    // Removed free-text filter is deliberately ignored, including old hidden values.
    if (f.beds !== "any" && (u.beds === null || (f.beds === '5+' ? u.beds < 5 : u.beds !== Number(f.beds)))) return false;
    if (f.baths !== "any" && (u.baths === null || u.baths < Number(f.baths.replace('+', '')))) return false;
    if (f.minSize > 0 && (u.sqft === null || u.sqft < f.minSize)) return false;
    if (petPermission(u, f.pets) !== 'confirmed') return false;
    if (parkingPermission(u, f.parking) !== 'confirmed') return false;
    const required = f.amenities ?? (f.amenity && f.amenity !== 'any' ? [f.amenity] : []);
    if (!required.every(label => discoverAmenityEvidence(u, label).status === 'confirmed')) return false;
    if (f.moveIn) {
      const fullDate = u.availability.match(/\d{4}-\d{2}-\d{2}/)?.[0];
      const avail = new Date(fullDate ?? (u.availability.replace("Available ", "") + " 2026"));
      if (!Number.isNaN(avail.valueOf()) && avail > new Date(f.moveIn)) return false;
    }
    return true;
  });
}
