import {it,expect} from 'vitest';
import {units} from './data';
import {groupMapMarkers} from './map-markers';
it('groups nearby markers without hiding any of the 13 listings',()=>{const grouped=groupMapMarkers(units);expect(grouped.flatMap(g=>g.units.map(u=>u.id)).sort()).toEqual(units.map(u=>u.id).sort());expect(grouped.some(g=>g.units.length>1)).toBe(true);});
it('keeps manual-filtered map inventory only',()=>{const filtered=units.filter(u=>u.cost.rent!<=2150);expect(groupMapMarkers(filtered).flatMap(g=>g.units.map(u=>u.id)).sort()).toEqual(filtered.map(u=>u.id).sort());});
it('zoom separates groups and never loses properties',()=>{expect(groupMapMarkers(units,2).length).toBeGreaterThanOrEqual(groupMapMarkers(units).length);expect(groupMapMarkers(units,2).flatMap(g=>g.units)).toHaveLength(13);});
