import { expect, it } from 'vitest';
import { emptyCriteria } from './apartment-search';
import { criteriaFilters, applyFilterPatch } from './shared-search-filters';
import { conversationalTurn, emptyConversation, personalizedSearch } from './conversation-engine';
import { resolvePlacesPayload, placesTextSearchBody } from './places-proximity';
import { matchedMapDestinations } from './matched-map-destinations';
import { units } from './data';

it('populates shared filters with exact query requirements and never merges empty defaults', () => {
 const c = conversationalTurn('Find a pet-friendly, two-bedroom apartment in Downtown Los Angeles under $3,500 per month, preferably near Whole Foods.', emptyCriteria, emptyConversation, emptyCriteria).criteria;
 expect(criteriaFilters(c)).toMatchObject({ maxPrice:3500, beds:'2', pets:'pet-friendly', location:'Downtown LA' });
 expect(applyFilterPatch(c, { baths:'2' })).toMatchObject({ budget:3500, beds:2, pet:'pet-friendly', baths:2, proximity:c.proximity });
});
it('fresh near-movie-theatre input replaces old apartment and destination requirements', () => {
 const c = conversationalTurn('near a movie theatre', { ...emptyCriteria, beds:2, budget:3500, pet:'dogs', amenities:['Gym'], proximity:{ destination:'Whole Foods',radiusMi:1,mode:'near' } }, emptyConversation, emptyCriteria).criteria;
 expect(c).toMatchObject({ beds:null, budget:null, pet:'any', amenities:[], proximity:{destination:'movie theatre'} });
 expect(c.importance?.['proximity']).toBe('flexible');
});
it.each(['movie theatre','movie theater','cinema'])('verifies %s from Google movie-theater identity without asking for choices', destination => {
 const input={request:{destination,radiusMi:1,mode:'near' as const},location:'Downtown LA'};
 expect(placesTextSearchBody(input).textQuery).toContain('movie theater in');
 const r=resolvePlacesPayload({places:[{id:'cinema',displayName:{text:'Regal LA Live'},formattedAddress:'100 Test St',location:{latitude:34.045,longitude:-118.25},types:['movie_theater']},{id:'wrong',displayName:{text:'Cinema Cafe'},formattedAddress:'200 Test St',location:{latitude:34.045,longitude:-118.25},types:['cafe']}]},input);
 expect(r.status).toBe('resolved'); expect(r.branches.map(b=>b.id)).toEqual(['cinema']); expect(r.candidates).toEqual([]);
});
it('Wholefoods queries resolve actual market branches only',()=>{
 const input={request:{destination:'Wholefoods',radiusMi:1,mode:'near' as const},location:''};
 expect(placesTextSearchBody(input).textQuery).toContain('Whole Foods Market');
 expect(resolvePlacesPayload({places:[{id:'wf',displayName:{text:'Whole Foods Market'},formattedAddress:'100 Test St',location:{latitude:34.045,longitude:-118.25}}]},input).branches.map(b=>b.id)).toEqual(['wf']);
});
it('with a gym is an apartment requirement; near a gym is independently optional',()=>{
 const c=conversationalTurn('Find an apartment with a gym near a park',emptyCriteria,emptyConversation,emptyCriteria).criteria;
 expect(c.amenities).toEqual(['Gym']); expect(c.proximity?.destination).toBe('park'); expect(c.importance?.['proximity']).toBe('flexible');
});
it('high preferences outweigh nice-to-haves but neither excludes apartment candidates',()=>{
 const u=units[0]; if(!u) throw Error('Missing inventory');
 const a={...u,id:'a',beds:2,baths:1}, b={...u,id:'b',beds:1,baths:2};
 const c={...emptyCriteria,beds:2,baths:2,importance:{beds:'high' as const,baths:'flexible' as const}};
 expect(personalizedSearch([b,a],c,emptyConversation).matches.map(m=>m.unit.id)).toEqual(['a','b']);
 expect(personalizedSearch([a,b],{...c,importance:{beds:'flexible',baths:'high'}},emptyConversation).matches.map(m=>m.unit.id)).toEqual(['b','a']);
});
it('map destinations remain empty with no selected apartment assessment',()=>{
 expect(matchedMapDestinations(null)).toEqual([]);
});
it('map destinations carry the calculated distance used by the place popup',()=>{
 const branch={id:'wf',name:'Whole Foods Market',address:'100 Test St',latitude:34.045,longitude:-118.25};
 const assessment={status:'confirmed' as const,label:'ok',branch,distanceMi:0.345,assessments:[{status:'confirmed' as const,label:'ok',branch,distanceMi:0.345},{status:'unknown' as const,label:'nope'}]};
 expect(matchedMapDestinations(assessment)).toEqual([{ ...branch, distanceMi:0.345 }]);
});
it('species, parking inclusion, and five-plus bedrooms retain exact manual semantics',()=>{
 const c=applyFilterPatch(emptyCriteria,{pets:'both',parking:'included',beds:'5+'});
 expect(c).toMatchObject({pet:'both',parkingChoice:'included',beds:5,bedsMin:5});
 expect(criteriaFilters(c)).toMatchObject({pets:'both',parking:'included',beds:'5+'});
});
