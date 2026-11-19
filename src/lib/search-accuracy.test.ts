import { describe, expect, it } from 'vitest';
import dataset from '../../data/real-dtla/pilot-buildings.json';
import { realUnitsFromDataset } from './real-data/adapter';
import { emptyCriteria, searchApartments } from './apartment-search';
import { conversationalTurn, emptyConversation, personalizedSearch } from './conversation-engine';
import { amenityEvidence } from './search-amenities';
import { assessProximity, extractProximity, straightLineMiles } from './search-proximity';

const units = realUnitsFromDataset(dataset);
const ava = units.find(u => u.buildingId === 'dtla-ava-little-tokyo');
const milano = units.find(u => u.buildingId === 'dtla-milano-lofts');
if (!ava || !milano) throw new Error('Known inventory fixtures missing');
const turn = (text: string) => conversationalTurn(text, emptyCriteria, emptyConversation, emptyCriteria);

describe('grounded search accuracy', () => {
  it.each(['two bedrooms', '2 bedrooms', '2-bedroom'])('normalizes %s while extracting all requirements', beds => {
    const c = turn(`${beds} in DTLA under $2,500 rent only, pet-friendly with parking and a balcony`).criteria;
    expect(c).toMatchObject({ beds: 2, location: 'Downtown LA', budget: 2500, pet: 'pet-friendly', parking: true, amenities: ['Balcony'] });
  });
  it('extracts gym AND pool, and laundry AND air conditioning', () => {
    expect(turn('Apartment in the Arts District with a gym and a pool').criteria.amenities).toEqual(['Gym', 'Pool']);
    expect(turn('studio in Little Tokyo with in-unit laundry and air conditioning').criteria.amenities).toEqual(['In-unit laundry', 'Air conditioning']);
  });
  it('requires both gym and pool for a confirmed combination on known listings', () => {
    const c = { ...emptyCriteria, amenities: ['Gym', 'Pool'] };
    const result = searchApartments([ava, milano], c);
    const match = result.matches.find(m => m.unit.id === ava.id);
    expect(match?.reasons.some(r => r.startsWith('Gym (building amenity)'))).toBe(true);
    expect(match?.reasons.some(r => r.startsWith('Pool (building amenity)'))).toBe(true);
    const unknown = result.matches.find(m => m.unit.id === milano.id);
    expect(unknown?.unknowns).toContain('Gym not listed; needs confirmation');
    expect(unknown?.unknowns).toContain('Pool not listed; needs confirmation');
    expect(unknown?.reasons.some(r => /^Gym|^Pool/.test(r))).toBe(false);
    expect(personalizedSearch([milano, ava], c, emptyConversation).matches[0]?.unit.id).toBe(ava.id);
  });
  it('excludes explicit amenity contradictions rather than treating them as matches', () => {
    const noPool = { ...ava, id: 'test-no-pool', amenities: ['Fitness center', 'No pool'] };
    expect(searchApartments([ava, noPool], { ...emptyCriteria, amenities: ['Gym', 'Pool'] }).matches.map(m => m.unit.id)).toEqual([ava.id]);
  });
  it('never confirms property-wide balconies or laundry for a specific official unit', () => {
    expect(amenityEvidence(ava, 'Balcony').status).toBe('unknown');
    expect(amenityEvidence(ava, 'In-unit laundry').status).toBe('unknown');
    expect(amenityEvidence({ ...ava, features: ['Private balcony', 'In-unit washer/dryer'] }, 'Balcony').status).toBe('confirmed');
    expect(amenityEvidence(ava, 'Air conditioning').status).toBe('unknown');
  });
  it('extracts arbitrary destinations, defaults to one mile and retains requirements on radius refinement', () => {
    const c = turn('Studio in Downtown LA near a Trader Joe’s with a balcony').criteria;
    expect(c.proximity).toMatchObject({ destination: 'Trader Joe’s', radiusMi: 1, mode: 'near' });
    expect(c.amenities).toEqual(['Balcony']);
    const next = conversationalTurn('within 0.5 miles', c, emptyConversation, emptyCriteria).criteria;
    expect(next.proximity?.radiusMi).toBe(0.5);
    expect(next.amenities).toEqual(['Balcony']);
    expect(extractProximity('near 123 Example Street with parking', null)?.destination).toBe('123 Example Street');
    expect(extractProximity('near a museum with a pool', c.proximity)).toEqual({ destination: 'museum', radiusMi: 1, mode: 'near' });
    expect(turn('2-bedroom apartment in DTLA within half a mile of Whole Foods').criteria.proximity).toEqual({ destination: 'Whole Foods', radiusMi: 0.5, mode: 'near' });
    expect(turn('Apartments in DTLA closest to Whole Foods at 788 S Grand Avenue').criteria.proximity).toMatchObject({ destination: 'Whole Foods at 788 S Grand Avenue', radiusMi: 1, mode: 'closest' });
  });
  it('retains unresolved destinations as unknown, not confirmed proximity', () => {
    expect(assessProximity(ava, { destination: 'Unresolved address', radiusMi: 1, mode: 'near' }, []).status).toBe('unknown');
    expect(searchApartments([ava], { ...emptyCriteria, proximity: { destination: 'Unresolved address', radiusMi: 1, mode: 'near' } }).matches[0]?.unknowns.some(x => x.includes('Google Places has not resolved'))).toBe(true);
  });
  it('calculates straight-line distance, nearest branch, changed destination and radius against official coordinates', () => {
    // These are explicit mathematical fixtures, NOT provider-resolved businesses.
    const origin = { latitude: ava.latitude ?? NaN, longitude: ava.longitude ?? NaN };
    const branches = [{ id: 'fixture-a', name: 'Coordinate fixture A', address: ava.buildingAddress ?? '', ...origin }, { id: 'fixture-b', name: 'Coordinate fixture B', address: 'Test coordinate only', latitude: origin.latitude + 0.03, longitude: origin.longitude }];
    expect(straightLineMiles(origin, origin)).toBe(0);
    expect(straightLineMiles(origin, branches[1] ?? origin)).toBeCloseTo(2.073, 2);
    const nearest = assessProximity(ava, { destination: 'Fixture', radiusMi: 1, mode: 'near' }, branches);
    expect('branch' in nearest ? nearest.branch.id : null).toBe('fixture-a');
    expect(assessProximity(milano, { destination: 'Fixture', radiusMi: 0.1, mode: 'near' }, branches.slice(0,1)).status).toBe('unmet');
    expect(assessProximity(ava, { destination: 'Changed fixture', radiusMi: 1, mode: 'near' }, branches.slice(1)).status).toBe('unmet');
    expect(assessProximity(ava, { destination: 'Changed fixture', radiusMi: 3, mode: 'near' }, branches.slice(1)).status).toBe('confirmed');
    const { latitude: omitted, ...withoutLocation } = ava;
    expect(assessProximity(withoutLocation, { destination: 'Fixture', radiusMi: 3, mode: 'near' }, branches).status).toBe('unknown');
    expect(assessProximity({ ...ava, dataSource: 'demo' }, { destination: 'Fixture', radiusMi: 3, mode: 'near' }, branches).status).toBe('unknown');
  });
});