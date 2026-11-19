import { describe, expect, it } from 'vitest';
import dataset from '../../data/real-dtla/pilot-buildings.json';
import { realUnitsFromDataset } from './real-data/adapter';
import { emptyCriteria, searchApartments } from './apartment-search';
import { conversationalTurn, emptyConversation, personalizedSearch } from './conversation-engine';
import { destinationRequests, extractDestinations, joinDestinations, assessDestinations, compareProximity } from './multi-proximity';
import { resolvePlacesPayload } from './places-proximity';
import type { ProximityResolution } from './search-proximity';

const units = realUnitsFromDataset(dataset);
const first = units[0];
if (!first || first.latitude === undefined || first.longitude === undefined) throw new Error('Official fixture missing');
const origin = { latitude: first.latitude, longitude: first.longitude };
const resolution = (destination: string, offset: number): ProximityResolution => ({ destination, status: 'resolved', location: '', areaLabel: 'DTLA', message: 'Coordinate test evidence', candidates: [], branches: [{ id: destination, name: destination, address: 'Test coordinate', ...origin, latitude: origin.latitude + offset }] });
describe('all-destination search', () => {
  it('extracts apartment requirements and every place in the same query', () => {
    const c = conversationalTurn('A pet-friendly, two-bedroom apartment near Whole Foods and a church.', emptyCriteria, emptyConversation, emptyCriteria).criteria;
    expect(c.beds).toBe(2); expect(c.pet).toBe('pet-friendly');
    expect(destinationRequests(c.proximity).map(r => r.destination)).toEqual(['Whole Foods', 'church']);
    expect(destinationRequests(c.proximity).map(r => r.radiusMi)).toEqual([1, 1]);
    expect(c.amenities).toEqual([]);
  });
  it('accepts unseen names, addresses, pharmacies and transit without a business catalogue', () => {
    expect(destinationRequests(extractDestinations('near Zora Noodle Lab, a pharmacy, and a Metro station', null)).map(r => r.destination)).toEqual(['Zora Noodle Lab', 'pharmacy', 'Metro station']);
    const c = conversationalTurn('A studio under $2,500 near my office at 123 Example Street and a gym', emptyCriteria, emptyConversation, emptyCriteria).criteria;
    expect(c.budget).toBe(2500); expect(c.beds).toBe(0); expect(c.amenities).toEqual([]);
    expect(destinationRequests(c.proximity).map(r => r.destination)).toEqual(['123 Example Street', 'gym']);
    expect(destinationRequests(extractDestinations('near my office at 123 Example Street, Los Angeles, CA 90012 and a gym', null)).map(r => r.destination)).toEqual(['123 Example Street, Los Angeles, CA 90012', 'gym']);
  });
  it('preserves existing places and apartment requirements through also and closer follow-ups', () => {
    const c = conversationalTurn('two bedrooms under $2,500 rent only near Wholefoods', emptyCriteria, emptyConversation, emptyCriteria).criteria;
    const next = conversationalTurn('also near a church', c, emptyConversation, emptyCriteria).criteria;
    const closer = conversationalTurn('closer to Whole Foods', next, emptyConversation, emptyCriteria).criteria;
    expect(destinationRequests(closer.proximity).map(r => r.destination)).toEqual(['Whole Foods', 'church']);
    expect(destinationRequests(closer.proximity)[0]?.mode).toBe('closest');
    expect(closer.budget).toBe(2500); expect(closer.beds).toBe(2);
  });
  it('requires all resolved radii and retains failed destinations as unknown', () => {
    const request = joinDestinations([{ destination: 'A', radiusMi: 1, mode: 'near' }, { destination: 'B', radiusMi: .5, mode: 'near' }]);
    if (!request) throw new Error('Request missing');
    const found = { ...resolution('A', 0), additional: [resolution('B', .02)] };
    expect(searchApartments([first], { ...emptyCriteria, proximity: request }, {}, {}, found).matches).toHaveLength(0);
    const unknown = assessDestinations(first, request, resolution('A', 0));
    expect(unknown.status).toBe('unknown'); expect(unknown.assessments?.map(a => a.status)).toEqual(['confirmed', 'unknown']);
  });
  it('ranks balanced combined distances ahead of one excellent but one poor distance', () => {
    const request = joinDestinations([{ destination: 'A', radiusMi: 5, mode: 'near' }, { destination: 'B', radiusMi: 5, mode: 'near' }]);
    if (!request) throw new Error('Request missing');
    const found = { ...resolution('A', 0), additional: [resolution('B', .04)] };
    const middle = { ...first, id: 'middle', latitude: origin.latitude + .02 };
    const edge = assessDestinations(first, request, found), balanced = assessDestinations(middle, request, found);
    expect(compareProximity(balanced, edge)).toBeLessThan(0);
    expect(personalizedSearch([first, middle], { ...emptyCriteria, proximity: request }, emptyConversation, {}, {}, found).matches[0]?.unit.id).toBe('middle');
  });
  it('retains explicit travel-time limits without fabricating supported route times', () => {
    const request = extractDestinations('near a church within 15 minutes walking', null);
    expect(request?.maxMinutes).toBe(15); expect(request?.travelMode).toBe('WALK');
    if (!request) throw new Error('Request missing');
    expect(assessDestinations(first, request, resolution(request.destination, 0)).status).toBe('unknown');
    expect(request.destination).toBe('church');
  });
  it('asks to choose when unfamiliar named places have distinct matches', () => {
    const payload = { places: ['a', 'b'].map((id, i) => ({ id, displayName: { text: `Zora ${id}` }, formattedAddress: `${i + 1} Test Street`, location: origin })) };
    const found = resolvePlacesPayload(payload, { request: { destination: 'Zora', radiusMi: 1, mode: 'near' }, location: '' });
    expect(found.status).toBe('ambiguous'); expect(found.candidates).toHaveLength(2);
  });
  it('rejects more than eight destinations instead of silently dropping one', () => {
    expect(() => extractDestinations(`near ${Array.from({ length: 9 }, (_, i) => `Place ${i}`).join(' and ')}`, null)).toThrow('eight');
  });
});