import type { BuildingGroup } from '@/lib/real-data/grouping';

export interface ListingPosition {
  lat: number;
  lng: number;
}

export interface MappedBuilding {
  group: BuildingGroup;
  position: ListingPosition;
}

/** Only finite, geographic source coordinates may produce a marker. */
export function listingPosition(group: BuildingGroup): ListingPosition | null {
  const { latitude, longitude } = group.representative;
  if (
    typeof latitude !== 'number' || !Number.isFinite(latitude) || Math.abs(latitude) > 90
    || typeof longitude !== 'number' || !Number.isFinite(longitude) || Math.abs(longitude) > 180
  ) return null;
  return { lat: latitude, lng: longitude };
}

export function partitionMapListings(groups: BuildingGroup[]) {
  const mapped: MappedBuilding[] = [];
  const unmapped: BuildingGroup[] = [];
  for (const group of groups) {
    const position = listingPosition(group);
    if (position) mapped.push({ group, position });
    else unmapped.push(group);
  }
  return { mapped, unmapped };
}

export function unitCount(groups: BuildingGroup[]) {
  return groups.reduce((total, group) => total + group.units.length, 0);
}
