import { describe, expect, it } from 'vitest';
import dataset from '../../data/real-dtla/pilot-buildings.json';
import { realUnitsFromDataset } from './real-data/adapter';
import { emptyCriteria, searchApartments } from './apartment-search';
import { isSpecificDestination, placesTextSearchBody, resolvePlacesPayload } from './places-proximity';
import type { ProximityRequest, ProximityResolution } from './search-proximity';

const units = realUnitsFromDataset(dataset);
const request = (destination: string, radiusMi = 1, mode: ProximityRequest['mode'] = 'near'): ProximityRequest => ({ destination, radiusMi, mode });
const input = (destination: string, location = 'Downtown LA', radiusMi = 1, mode: ProximityRequest['mode'] = 'near') => ({ request: request(destination, radiusMi, mode), location });
const place = (id: string, name: string, formattedAddress: string, latitude: number, longitude: number) => ({ id, displayName: { text: name, languageCode: 'en' }, formattedAddress, location: { latitude, longitude } });
const exactPlaces = { places: [
  place('market', 'Whole Foods Market', '788 S Grand Ave, Los Angeles, CA 90017, USA', 34.0461171, -118.25748),
  place('bakery', 'Whole Foods Bakery', '788 S Grand Ave, Los Angeles, CA 90017, USA', 34.045777, -118.257404),
] };
const resolution = (value: ProximityRequest, branches: ProximityResolution['branches'], location = 'Downtown LA'): ProximityResolution => ({ status: 'resolved', destination: value.destination, location, areaLabel: 'Downtown Los Angeles', branches, candidates: [], message: 'Resolved test provider coordinates' });

describe('Google Places proximity resolution', () => {
  it.each(['Whole Foods', 'Vons', 'parks', 'churches'])('automatically uses matching branches for %s', destination => {
    const name = destination === 'Whole Foods' ? 'Whole Foods Market' : destination === 'Vons' ? 'Vons' : destination;
    const found = resolvePlacesPayload({ places: [place('a', name, '100 Grand Ave', 34.045, -118.25), place('b', name, '200 Grand Ave', 34.05, -118.24)] }, input(destination));
    expect(found.status).toBe('resolved'); expect(found.branches.map(b => b.id)).toEqual(['a', 'b']);
    expect(found.candidates).toEqual([]);
  });
  it('requires the named market identity even at an exact address', () => {
    const result = resolvePlacesPayload(exactPlaces, input('Whole Foods at 788 S Grand Avenue'));
    expect(result.status).toBe('resolved');
    expect(result.branches.map(branch => branch.id)).toEqual(['market']);
    expect(result.candidates).toEqual([]);
  });
  it('keeps a verified Whole Foods branch when another provider row lacks coordinates', () => {
    const result = resolvePlacesPayload({ places: [exactPlaces.places[0], { id: 'incomplete', displayName: { text: 'Whole Foods Market' }, formattedAddress: 'Missing coordinate fixture' }] }, input('Whole Foods'));
    expect(result.status).toBe('resolved');
    expect(result.branches.map(branch => branch.id)).toEqual(['market']);
    expect(result.candidates).toEqual([]);
  });
  it('does not manufacture coordinates when all provider locations are incomplete', () => {
    const result = resolvePlacesPayload({ places: [{ id: 'missing', displayName: { text: 'Whole Foods Market' }, formattedAddress: 'Missing coordinate fixture' }] }, input('Whole Foods'));
    expect(result.status).toBe('failed');
    expect(result.branches).toEqual([]);
    expect(result.message).toContain('coordinates');
  });
  it('rejects out-of-range provider coordinates without losing a valid market', () => {
    const result = resolvePlacesPayload({ places: [exactPlaces.places[0], place('invalid', 'Whole Foods Market', 'Invalid coordinate fixture', 134, -118.25)] }, input('Whole Foods'));
    expect(result.status).toBe('resolved');
    expect(result.branches.map(branch => branch.id)).toEqual(['market']);
  });
  it('ignores nearby parking at a different street number for an exact-address request', () => {
    const result = resolvePlacesPayload({ places: [...exactPlaces.places, place('parking', 'WHOLE FOODS PARKING', '770 S Grand Ave, Los Angeles, CA 90014, USA', 34.0465, -118.257)] }, input('Whole Foods at 788 S Grand Avenue'));
    expect(result.status).toBe('resolved');
    expect(result.branches.map(branch => branch.id)).toEqual(['market']);
  });
  it('asks for clarification when a specific destination resolves to different addresses', () => {
    const result = resolvePlacesPayload({ places: [exactPlaces.places[0], place('other', 'Whole Foods Market', '788 S Hope St, Los Angeles, CA 90017, USA', 34.043, -118.261)] }, input('Whole Foods at 788 S Grand Avenue'));
    expect(result.status).toBe('ambiguous');
    expect(result.branches).toEqual([]);
    expect(result.candidates).toHaveLength(2);
  });
  it('keeps all real branches for chain and category nearest-location calculations', () => {
    const result = resolvePlacesPayload({ places: [place('a', 'Somisomi', '332 E 2nd St, Los Angeles, CA 90012, USA', 34.0485269, -118.2408003), place('b', 'Salt & Straw', '829 E 3rd St, Los Angeles, CA 90013, USA', 34.0459932, -118.2354889)].map(p => ({ ...p, types: ['ice_cream_shop'] })) }, input('ice cream shop', 'Little Tokyo'));
    expect(result.status).toBe('resolved');
    expect(result.branches).toHaveLength(2);
    expect(isSpecificDestination('ice cream shop')).toBe(false);
  });
  it('uses bounded Places New queries and the requested supported search area', () => {
    const exact = placesTextSearchBody(input('Whole Foods at 788 S Grand Avenue'));
    expect(exact.pageSize).toBe(5);
    expect(exact.textQuery).toContain('788 S Grand Avenue');
    expect(exact).toHaveProperty('locationBias');
    const category = placesTextSearchBody(input('ice cream shop', 'Little Tokyo'));
    expect(category.pageSize).toBe(20);
    expect(category.textQuery).toBe('ice cream shop in Little Tokyo, Los Angeles, CA');
    expect(category).toHaveProperty('locationBias.circle');
    expect('locationRestriction' in category).toBe(false);
  });
  it('filters real units by straight-line radius and changes qualifying results when radius changes', () => {
    const branch = { id: 'market', name: 'Whole Foods Market', address: '788 S Grand Ave, Los Angeles, CA 90017, USA', latitude: 34.0461171, longitude: -118.25748 };
    const halfMile = request('Whole Foods', 0.5);
    const threeMiles = request('Whole Foods', 3);
    const half = searchApartments(units, { ...emptyCriteria, location: 'Downtown LA', proximity: halfMile, importance: { proximity: 'must' } }, {}, {}, resolution(halfMile, [branch]));
    const three = searchApartments(units, { ...emptyCriteria, location: 'Downtown LA', proximity: threeMiles, importance: { proximity: 'must' } }, {}, {}, resolution(threeMiles, [branch]));
    expect(half.matches.some(match => match.unit.buildingId === 'dtla-milano-lofts')).toBe(true);
    expect(half.matches.some(match => match.unit.buildingId === 'dtla-ava-little-tokyo')).toBe(false);
    expect(three.matches.length).toBeGreaterThan(half.matches.length);
    expect(three.matches.every(match => match.proximity?.status === 'confirmed')).toBe(true);
  });
  it('ranks closest searches by distance without imposing the near radius', () => {
    const branch = { id: 'market', name: 'Whole Foods Market', address: '788 S Grand Ave, Los Angeles, CA 90017, USA', latitude: 34.0461171, longitude: -118.25748 };
    const closest = request('Whole Foods', 0.01, 'closest');
    const result = searchApartments(units, { ...emptyCriteria, location: 'Downtown LA', proximity: closest }, {}, {}, resolution(closest, [branch]));
    const distances = result.matches.map(match => match.proximity && 'distanceMi' in match.proximity ? match.proximity.distanceMi : Number.POSITIVE_INFINITY);
    expect(result.matches).toHaveLength(66);
    expect(distances).toEqual([...distances].sort((a, b) => a - b));
    expect(result.matches[0]?.proximity?.status).toBe('confirmed');
  });
  it('keeps failed lookups and missing coordinates unknown rather than confirmed', () => {
    const failed: ProximityResolution = { status: 'failed', destination: 'Whole Foods', location: 'Downtown LA', areaLabel: 'Downtown Los Angeles', branches: [], candidates: [], message: 'Lookup failed' };
    const result = searchApartments(units, { ...emptyCriteria, proximity: request('Whole Foods') }, {}, {}, failed);
    expect(result.matches.length).toBeGreaterThan(0);
    expect(result.matches.every(match => match.proximity?.status === 'unknown')).toBe(true);
    expect(result.matches[0]?.unknowns).toContain('Lookup failed');
  });
});
