import { describe, expect, it } from 'vitest';
import pilot from '../../data/real-dtla/pilot-buildings.json';
import { realUnitsFromDataset, type PilotDataset } from './real-data/adapter';
import { BUILDING_AREAS, DTLA_LOCATION, LOCATION_OPTIONS, matchesLocation, onboardingLocation } from './locations';
import { filterDiscoverUnits } from './discover-filter';
import { searchApartments, criteriaSchema } from './apartment-search';
import { onboardingCriteria } from './demo-preferences';
import { conversationalTurn, emptyConversation } from './conversation-engine';

const real = realUnitsFromDataset(pilot as unknown as PilotDataset);
const groups = (list: typeof real) => [...new Set(list.map(u => u.buildingId))].sort();
const defaults = { maxPrice: null, priceBasis: 'total' as const, q: '', beds: 'any', baths: 'any', minSize: 0, pets: 'any', parking: 'any', amenity: 'any', moveIn: '' };
const expected: Record<string, string[]> = {
  'Arts District': ['dtla-ava-arts-district', 'dtla-amp-lofts', 'dtla-aliso', 'dtla-alloy', 'dtla-garey-building'],
  'Little Tokyo': ['dtla-ava-little-tokyo', 'dtla-sakura-crossing'],
  'South Park': ['dtla-717-olympic', 'dtla-the-eden', 'dtla-circa-la'],
  'Financial District': ['dtla-milano-lofts', 'dtla-pegasus'],
};
describe('clean address-based locations', () => {
  it('offers exactly the five requested unique locations', () => {
    expect(LOCATION_OPTIONS).toEqual(['Downtown Los Angeles (DTLA)', 'Arts District', 'Little Tokyo', 'South Park', 'Financial District']);
    expect(new Set(LOCATION_OPTIONS).size).toBe(5);
  });
  it('DTLA includes all fifteen buildings in Discover and Search', () => {
    expect(groups(filterDiscoverUnits(real, { ...defaults, location: DTLA_LOCATION }))).toHaveLength(15);
    expect(groups(searchApartments(real, criteriaSchema.parse({ location: DTLA_LOCATION })).matches.map(m => m.unit))).toHaveLength(15);
  });
  for (const [location, ids] of Object.entries(expected)) {
    it(`extracts a typed ${location} search without changing other preferences`, () => {
      const current = criteriaSchema.parse({ beds: 1, budget: 4000, parking: true });
      const turn = conversationalTurn(`Find apartments in ${location}`, current, { ...emptyConversation, budgetConfirmed: true }, current);
      expect(turn.criteria.location).toBe(location);
      expect(turn.criteria.budget).toBe(4000);
      expect(turn.criteria.beds).toBe(1);
      expect(turn.criteria.parking).toBe(true);
    });
    it(`${location} returns only the verified buildings in Discover and Search`, () => {
      const discover = filterDiscoverUnits(real, { ...defaults, location });
      expect(groups(discover)).toEqual([...ids].sort());
      expect(groups(searchApartments(real, criteriaSchema.parse({ location })).matches.map(m => m.unit))).toEqual([...ids].sort());
      // The retired text field cannot constrain the optional Neighborhood control.
      expect(groups(filterDiscoverUnits(real, { ...defaults, q: location }))).toHaveLength(15);
    });
  }
  it('keeps ambiguous buildings under DTLA without arbitrary neighborhood assignments', () => {
    for (const id of ['dtla-artisan-on-2nd', 'dtla-stoa', 'dtla-thea-at-metropolis']) {
      const unit = real.find(u => u.buildingId === id);
      if (!unit) throw new Error('Missing test building');
      expect(matchesLocation(unit, DTLA_LOCATION)).toBe(true);
      expect(LOCATION_OPTIONS.slice(1).some(area => matchesLocation(unit, area))).toBe(false);
    }
  });
  it('ties review evidence to exact existing addresses without altering source neighborhoods', () => {
    for (const [id, record] of Object.entries(BUILDING_AREAS)) {
      const building = pilot.buildings.find(b => b.building_id === id);
      expect(building?.address.street).toBe(record.address);
      const unit = real.find(u => u.buildingId === id);
      expect(unit?.neighborhood).toBe(building?.neighborhood.value);
    }
  });
  for (const location of LOCATION_OPTIONS) {
    it(`preserves ${location} in saved onboarding preferences`, () => {
      const saved = JSON.parse(JSON.stringify(onboardingCriteria(location, null, null, [], '')));
      expect(criteriaSchema.parse(saved).location).toBe(location);
    });
  }
  it('restores legacy DTLA and rejects operator labels as onboarding choices', () => {
    expect(onboardingLocation('Downtown Los Angeles')).toBe(DTLA_LOCATION);
    expect(onboardingLocation('South Park (Greystar grouping)')).toBe(DTLA_LOCATION);
  });
});