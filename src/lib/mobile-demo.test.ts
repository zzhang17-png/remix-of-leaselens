import { describe, expect, it } from 'vitest';
import { units } from './data';
import { computeCost } from './cost';
import { onboardingCriteria } from './demo-preferences';
import { defaultDiscoverState } from './discover-state';
import { searchApartments, criteriaSchema } from './apartment-search';
const expected=[['The Olive Lofts','Arts District',2350,1,1],['Grand Central Residences','Downtown Los Angeles',2150,0,1],['Skyline on Hope','South Park',2750,1,1],['Little Tokyo Living','Little Tokyo',2280,1,1],['The Fig Apartments','Financial District',2450,1,1],['Echo Courtyard','Echo Park',2100,0,1],['The Alameda House','Arts District',3150,2,2],['Spring Street Studios','Historic Core',1950,0,1],['Lumière DTLA','South Park',2650,1,1],['The Metroline','Westlake',2050,1,1]];
describe('mobile fictional inventory',()=>{
 it('preserves the original three and adds exactly ten unique apartments',()=>{expect(units.map(u=>u.id).slice(0,3)).toEqual(['juniper-512','solana-804','olive-306']);expect(units).toHaveLength(13);expect(new Set(units.map(u=>u.id)).size).toBe(13);});
 for(const [name,area,rent,beds,baths] of expected) it(`retains the specified values for ${name}`,()=>{const unit=units.find(u=>u.building===name);expect([unit?.neighborhood,unit?.cost.rent,unit?.beds,unit?.baths]).toEqual([area,rent,beds,baths]);});
 it('calculates every new total from stated recurring fees, including chosen pets and parking',()=>{for(const unit of units.slice(3)){const c=unit.cost;const total=computeCost(c,{parkingOn:true,petOn:true,overrides:{}});expect(total.monthlyTotal).toBe(c.rent!+c.requiredFees!+Number(c.parking)+Number(c.petRent)+c.utilities!+c.insurance!);expect(total.leaseAverage).toBe(total.monthlyTotal);}});
 it('has valid neighborhood coordinates, windows and transit information',()=>{for(const u of units.slice(3)){expect(u.latitude).toBeGreaterThan(34);expect(u.longitude).toBeLessThan(-118);expect(u.windows.length).toBeGreaterThan(0);expect(u.pois.some(p=>p.kind==='transit')).toBe(true);}});
 it('makes all 13 available to the shared deterministic engine',()=>expect(searchApartments(units,criteriaSchema.parse({})).matches).toHaveLength(13));
 it('excludes new no-parking and no-pet properties from hard requirements',()=>{const result=searchApartments(units,criteriaSchema.parse({parking:true,pet:'pet-friendly'}));expect(result.matches.map(m=>m.unit.id)).not.toContain('spring-studios-209');expect(result.matches.map(m=>m.unit.id)).not.toContain('metroline-303');});
});
describe('onboarding context',()=>{
 it('initializes AI context without changing manual criteria',()=>{const manual=structuredClone(defaultDiscoverState);const ai=onboardingCriteria('Arts District',2500,1,['Pet-Friendly','Parking','Natural Sunlight','Short Commute'],'2026-12-01');expect(ai.location).toBe('Arts District');expect(ai.budget).toBe(2500);expect(ai.pet).toBe('pet-friendly');expect(ai.parking).toBe(true);expect(ai.sunlight).toBe('bright');expect(ai.commuteMax).toBe(null);expect(ai.lifestyle).toContain('Short Commute');expect(manual).toEqual(defaultDiscoverState);});
});
