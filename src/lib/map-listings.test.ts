import { describe, expect, it } from 'vitest';
import pilot from '../../data/real-dtla/pilot-buildings.json';
import { realUnitsFromDataset, type PilotDataset } from './real-data/adapter';
import { groupUnitsByBuilding } from './real-data/grouping';
import { partitionMapListings, unitCount } from './map-listings';

const groups = groupUnitsByBuilding(realUnitsFromDataset(pilot as unknown as PilotDataset));

describe('Google map listing coordinates', () => {
  it('maps all 15 active buildings and 66 units from official-page coordinates', () => {
    const { mapped, unmapped } = partitionMapListings(groups);
    expect(groups).toHaveLength(15);
    expect(mapped).toHaveLength(15);
    expect(unmapped).toHaveLength(0);
    expect(unitCount(groups)).toBe(66);
    for (const { group, position } of mapped) {
      expect(position).toEqual({ lat: group.representative.latitude, lng: group.representative.longitude });
    }
  });

  it('identifies missing or invalid locations without inventing positions', () => {
    const group = groups[0]!;
    const missing = structuredClone(group);
    delete (missing.representative as Partial<typeof missing.representative>).latitude;
    const invalid = { ...group, representative: { ...group.representative, longitude: 999 } };
    const result = partitionMapListings([missing, invalid]);
    expect(result.mapped).toEqual([]);
    expect(result.unmapped.map(item => item.buildingId)).toEqual([group.buildingId, group.buildingId]);
    expect(unitCount(result.unmapped)).toBe(group.units.length * 2);
  });
});
