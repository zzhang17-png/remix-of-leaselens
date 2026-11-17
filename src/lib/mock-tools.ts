import { z } from 'zod';
import type { Tour, Unit } from './types';
export const MOCK_KEY = 'lease-lens-demo-tools-v1';
export const questionStatuses = ['Unanswered', 'Answered', 'Needs Follow-Up'] as const;
const draft = z.object({id:z.string(),unitId:z.string(),subject:z.string(),body:z.string(),created:z.string(),to:z.string().optional(),threadId:z.string().optional()});
const legacyCheck=z.object({id:z.string(),topic:z.string(),question:z.string(),status:z.enum(['To check','Confirmed','Concern','Still unanswered']),answer:z.string(),custom:z.boolean().optional(),includeInCompare:z.boolean().optional()});
const visit = z.object({id:z.string(),unitId:z.string(),date:z.string(),time:z.string(),endTime:z.string().default(''),notes:z.string(),status:z.enum(['Planned','Completed','Canceled']).default('Planned'),title:z.string().default('Apartment Tour'),type:z.enum(['Personal Verification Visit','Personal Apartment Tour']).default('Personal Verification Visit'),rating:z.number().nullable().default(null),checklist:z.array(legacyCheck).default([]),googleEventId:z.string().optional(),googleEventUrl:z.string().optional(),calendarOwnerId:z.string().optional(),timeZone:z.string().optional(),propertyAddress:z.string().optional()});
const item = z.object({id:z.string(),unitId:z.string(),text:z.string(),status:z.enum(questionStatuses),notes:z.string()});
const message=z.object({id:z.string(),direction:z.enum(['outgoing','incoming']),body:z.string(),created:z.string(),to:z.string().optional()});
const thread=z.object({id:z.string(),unitId:z.string(),subject:z.string(),messages:z.array(message)});
export const mockSchema = z.object({drafts:z.array(draft),visits:z.array(visit),items:z.array(item),reviewed:z.array(z.string()),threads:z.array(thread).default([]),evidence:z.array(z.object({unitId:z.string(),threadId:z.string(),confirmed:z.array(z.string()),newInformation:z.array(z.string()),unresolved:z.array(z.string()),conflicts:z.array(z.string())})).default([]),activity:z.array(z.object({id:z.string(),unitId:z.string(),eventId:z.string().optional(),text:z.string(),created:z.string()})).default([])});
export type MockState=z.infer<typeof mockSchema>;
export type Draft=z.infer<typeof draft>;
export type Visit=z.infer<typeof visit>;
export type CheckItem=z.infer<typeof item>;
export type MailThread=z.infer<typeof thread>;
export const emptyMock:MockState=mockSchema.parse({drafts:[],visits:[],items:[],reviewed:[]});
export const noiseChecklist=['Check traffic noise near the building','Listen for noise from neighboring units','Evaluate bedroom noise levels','Check hallway and elevator noise','Inspect window sound insulation','Ask about building quiet hours','Record observations'];
export function verificationStatus(state:MockState,unitId:string){
 if(state.reviewed.includes(unitId))return 'Personally Reviewed';
 if(state.visits.some(v=>v.unitId===unitId&&v.status==='Planned'))return 'Verification Planned';
 if(state.items.some(i=>i.unitId===unitId))return 'Questions Saved';return 'Not Verified';
}
export function addVisit(state:MockState,input:z.input<typeof visit>):MockState{
 const record=visit.parse(input);if(record.unitId==='juniper-512'&&!record.checklist.length)record.checklist=personalizedChecklist.map((question,i)=>({id:`${record.id}-personal-${i}`,topic:'Personal verification',question,status:'To check',answer:''}));const existing=state.items.filter(i=>i.unitId===record.unitId).map(i=>i.text);
 return {...state,visits:[...state.visits.filter(v=>v.id!==record.id),record],items:[...state.items,...(record.unitId==='juniper-512'?personalizedChecklist:noiseChecklist).filter(text=>!existing.includes(text)).map((text,i)=>({id:`${record.id}-check-${i}`,unitId:record.unitId,text,status:'Unanswered' as const,notes:''}))]};
}
export function asTour(v:Visit):Tour{return {...v,completed:v.status==='Completed'};}
export function importLegacyTours(state:MockState,tours:Tour[]):MockState{return tours.reduce((s,t)=>s.visits.some(v=>v.id===t.id)?s:addVisit(s,{...t,status:t.completed?'Completed':'Planned',type:'Personal Apartment Tour',title:'Apartment Tour'}),state);}
export function logActivity(s:MockState,unitId:string,text:string,eventId?:string):MockState{return {...s,activity:[...s.activity,{id:crypto.randomUUID(),unitId,text,created:new Date().toISOString(),...(eventId?{eventId}:{})}]};}
export function updateVisit(s:MockState,id:string,patch:Partial<Visit>):MockState {const old=s.visits.find(v=>v.id===id);if(!old)return s;return logActivity({...s,visits:s.visits.map(v=>v.id===id?{...v,...patch,id,unitId:v.unitId}:v)},old.unitId,`Visit ${patch.status??'updated'} · ${patch.date??old.date} at ${patch.time??old.time}`,id);}
export function generateInquiry(unit:Unit,request:string){const name=`${unit.building} ${unit.unit}`;return {subject:`Apartment inquiry — ${name}`,body:`Hello leasing team,\n\nI'm interested in ${name} in ${unit.neighborhood}.\n\n${request.trim()||'Could you share the current availability, complete recurring fees, pet policy and parking options?'}\n\nPlease clarify any details that are not yet confirmed, and whether an in-person tour may be possible.\n\nThank you,\nProspective Resident`};}
export function simulateSend(s:MockState,draftId:string):MockState {const d=s.drafts.find(x=>x.id===draftId);if(!d)return s;const id=d.threadId??d.id;const msg={id:crypto.randomUUID(),direction:'outgoing' as const,body:d.body,to:d.to,created:new Date().toISOString()};const old=s.threads.find(t=>t.id===id);return logActivity({...s,drafts:s.drafts.filter(x=>x.id!==draftId),threads:old?s.threads.map(t=>t.id===id?{...t,messages:[...t.messages,msg]}:t):[...s.threads,{id,unitId:d.unitId,subject:d.subject,messages:[msg]}]},d.unitId,'Email sent in simulation only.');}
export function simulateReply(s:MockState,id:string):MockState {const t=s.threads.find(t=>t.id===id);if(!t||t.messages.at(-1)?.direction!=='outgoing')return s;const body='Simulated leasing-office reply — not property information.\n\nThanks for your interest. We have not confirmed availability, total fees, parking, pet terms or nighttime noise conditions in this demo. Please send your specific questions and preferred tour times. A personal visit plan is not a confirmed appointment.';return logActivity({...s,threads:s.threads.map(t=>t.id===id?{...t,messages:[...t.messages,{id:crypto.randomUUID(),direction:'incoming' as const,body,created:new Date().toISOString()}]}:t)},t.unitId,'Simulated reply received; listing facts remain unverified.');}
export const personalizedChecklist=['Check nighttime noise','Verify recurring fees','Inspect package security','Measure the bedroom','Observe natural light'];
export function mockRecipient(unit:Unit){return `leasing@${unit.building.toLowerCase().replace(/[^a-z0-9]/g,'')}.example`;}
export function propertyInquiry(unit:Unit){return {to:mockRecipient(unit),subject:`Question About ${unit.building} ${unit.unit}`,body:`Hi ${unit.building} Leasing Team,\n\nI’m interested in Unit ${unit.unit} and had a few questions before scheduling a tour.\n\nCould you please confirm:\n\n• Whether there are any recurring monthly fees not included in the listed rent\n• Whether the unit is generally quiet at night\n• Current availability\n• Parking fees or requirements\n• Pet policies and related fees\n• Available tour times\n\nThank you!`};}
export const juniperMockReply=`MOCK leasing-office reply — classroom simulation only, not verified property information.

Hi prospective resident,

Unit 512 is currently available in this fictional scenario. Assigned garage parking costs $180 per month. Cats and dogs under 40 lb are allowed, with a maximum of two pets and $50 monthly pet rent.

There is an additional $35 monthly package/service fee, separate from the $55 required fees in the original demo listing. This additional fee was not shown in the original listing.

Building quiet hours are 10 PM to 7 AM. We cannot guarantee actual nighttime noise levels in the unit.

Please share your preferred tour date and time. We have not confirmed available tour times or a tour appointment.

Juniper House Leasing Team (mock)`;
export function ensureMockInbox(s:MockState):MockState {if(s.threads.some(t=>t.id==='juniper-mock-inbox'))return s;return {...s,threads:[...s.threads,{id:'juniper-mock-inbox',unitId:'juniper-512',subject:'Re: Question About Juniper House 512',messages:[{id:'juniper-mock-reply',direction:'incoming',body:juniperMockReply,created:'2026-10-21T12:00:00Z'}]}]};}
export function analyzeReply(t:MailThread){const reply=[...t.messages].reverse().find(m=>m.direction==='incoming');if(!reply)return null;const text=reply.body;const confirmed:string[]=[],newInformation:string[]=[],conflicts:string[]=[];
 if(text.includes('Unit 512 is currently available'))confirmed.push('Availability: Unit 512 is available in the mock reply.');
 if(text.includes('parking costs $180 per month'))confirmed.push('Parking fee: $180/month for assigned garage parking (mock reply).');
 if(text.includes('Cats and dogs under 40 lb'))confirmed.push('Pet policy: cats/dogs under 40 lb, two maximum, $50/month pet rent (mock reply).');
 if(text.includes('additional $35 monthly package/service fee'))newInformation.push('Additional recurring fee: $35/month package/service fee, separate from the listed $55 required fees (mock reply).');
 if(text.includes('quiet hours are 10 PM to 7 AM'))newInformation.push('Building quiet hours: 10 PM–7 AM (mock reply); this is not a noise guarantee.');
 if(text.includes('This additional fee was not shown in the original listing'))conflicts.push('The original listing omitted the newly disclosed $35 monthly package/service fee. Original True Cost remains unchanged.');
 const unresolved=confirmed.length?['Actual nighttime noise level','Available tour times and appointment confirmation']:['Current availability','Complete recurring fees','Parking and pet terms','Nighttime noise','Tour confirmation'];
 return {summary:confirmed.length?'Mock reply evidence only — not independently verified facts.':'The simulated reply acknowledges interest but confirms no property details or appointment.',confirmed,newInformation,unresolved,conflicts,followUp:confirmed.length?'Could you clarify actual nighttime noise, itemize the additional package/service fee and confirm available tour times?':'Could you confirm current availability, a full itemized monthly cost, pet and parking terms, and nighttime noise conditions? Please let me know which tour times are available.'};}
export function applyReplyEvidence(s:MockState,t:MailThread):MockState {const a=analyzeReply(t);if(!a)return s;return logActivity({...s,evidence:[...s.evidence.filter(e=>e.unitId!==t.unitId),{unitId:t.unitId,threadId:t.id,confirmed:a.confirmed,newInformation:a.newInformation,unresolved:a.unresolved,conflicts:a.conflicts}]},t.unitId,'Mock reply analysis saved as demo evidence; original listing and personal review remain unchanged.');}
export function isNoiseVerification(text:string){return /solana/i.test(text)&&/quiet|noise/i.test(text);}
