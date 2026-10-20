import { z } from 'zod';
import type { Tour, Unit } from './types';
export const MOCK_KEY = 'lease-lens-demo-tools-v1';
export const questionStatuses = ['Unanswered', 'Answered', 'Needs Follow-Up'] as const;
const draft = z.object({id:z.string(),unitId:z.string(),subject:z.string(),body:z.string(),created:z.string(),threadId:z.string().optional()});
const legacyCheck=z.object({id:z.string(),topic:z.string(),question:z.string(),status:z.enum(['To check','Confirmed','Concern','Still unanswered']),answer:z.string(),custom:z.boolean().optional(),includeInCompare:z.boolean().optional()});
const visit = z.object({id:z.string(),unitId:z.string(),date:z.string(),time:z.string(),endTime:z.string().default(''),notes:z.string(),status:z.enum(['Planned','Completed','Canceled']).default('Planned'),title:z.string().default('Apartment Tour'),type:z.enum(['Personal Verification Visit','Personal Apartment Tour']).default('Personal Verification Visit'),rating:z.number().nullable().default(null),checklist:z.array(legacyCheck).default([])});
const item = z.object({id:z.string(),unitId:z.string(),text:z.string(),status:z.enum(questionStatuses),notes:z.string()});
const message=z.object({id:z.string(),direction:z.enum(['outgoing','incoming']),body:z.string(),created:z.string()});
const thread=z.object({id:z.string(),unitId:z.string(),subject:z.string(),messages:z.array(message)});
export const mockSchema = z.object({drafts:z.array(draft),visits:z.array(visit),items:z.array(item),reviewed:z.array(z.string()),threads:z.array(thread).default([]),activity:z.array(z.object({id:z.string(),unitId:z.string(),eventId:z.string().optional(),text:z.string(),created:z.string()})).default([])});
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
 const record=visit.parse(input);const existing=state.items.filter(i=>i.unitId===record.unitId).map(i=>i.text);
 return {...state,visits:[...state.visits.filter(v=>v.id!==record.id),record],items:[...state.items,...noiseChecklist.filter(text=>!existing.includes(text)).map((text,i)=>({id:`${record.id}-check-${i}`,unitId:record.unitId,text,status:'Unanswered' as const,notes:''}))]};
}
export function asTour(v:Visit):Tour{return {...v,completed:v.status==='Completed'};}
export function importLegacyTours(state:MockState,tours:Tour[]):MockState{return tours.reduce((s,t)=>s.visits.some(v=>v.id===t.id)?s:addVisit(s,{...t,status:t.completed?'Completed':'Planned',type:'Personal Apartment Tour',title:'Apartment Tour'}),state);}
export function logActivity(s:MockState,unitId:string,text:string,eventId?:string):MockState{return {...s,activity:[...s.activity,{id:crypto.randomUUID(),unitId,text,created:new Date().toISOString(),...(eventId?{eventId}:{})}]};}
export function updateVisit(s:MockState,id:string,patch:Partial<Visit>):MockState {const old=s.visits.find(v=>v.id===id);if(!old)return s;return logActivity({...s,visits:s.visits.map(v=>v.id===id?{...v,...patch,id,unitId:v.unitId}:v)},old.unitId,`Visit ${patch.status??'updated'} · ${patch.date??old.date} at ${patch.time??old.time}`,id);}
export function generateInquiry(unit:Unit,request:string){const name=`${unit.building} ${unit.unit}`;return {subject:`Apartment inquiry — ${name}`,body:`Hello leasing team,\n\nI'm interested in ${name} in ${unit.neighborhood}.\n\n${request.trim()||'Could you share the current availability, complete recurring fees, pet policy and parking options?'}\n\nPlease clarify any details that are not yet confirmed, and whether an in-person tour may be possible.\n\nThank you,\nProspective Resident`};}
export function simulateSend(s:MockState,draftId:string):MockState {const d=s.drafts.find(x=>x.id===draftId);if(!d)return s;const id=d.threadId??d.id;const msg={id:crypto.randomUUID(),direction:'outgoing' as const,body:d.body,created:new Date().toISOString()};const old=s.threads.find(t=>t.id===id);return logActivity({...s,drafts:s.drafts.filter(x=>x.id!==draftId),threads:old?s.threads.map(t=>t.id===id?{...t,messages:[...t.messages,msg]}:t):[...s.threads,{id,unitId:d.unitId,subject:d.subject,messages:[msg]}]},d.unitId,'Email sent in simulation only.');}
export function simulateReply(s:MockState,id:string):MockState {const t=s.threads.find(t=>t.id===id);if(!t||t.messages.at(-1)?.direction!=='outgoing')return s;const body='Simulated leasing-office reply — not property information.\n\nThanks for your interest. We have not confirmed availability, total fees, parking, pet terms or nighttime noise conditions in this demo. Please send your specific questions and preferred tour times. A personal visit plan is not a confirmed appointment.';return logActivity({...s,threads:s.threads.map(t=>t.id===id?{...t,messages:[...t.messages,{id:crypto.randomUUID(),direction:'incoming' as const,body,created:new Date().toISOString()}]}:t)},t.unitId,'Simulated reply received; listing facts remain unverified.');}
export function analyzeReply(t:MailThread){const reply=[...t.messages].reverse().find(m=>m.direction==='incoming');if(!reply)return null;return {summary:'The simulated reply acknowledges interest but confirms no property details or appointment.',unresolved:['Current availability','Complete recurring fees','Parking and pet terms','Nighttime noise','Tour confirmation'],followUp:'Could you confirm current availability, a full itemized monthly cost, pet and parking terms, and nighttime noise conditions? Please let me know which tour times are available.'};}
export function isNoiseVerification(text:string){return /solana/i.test(text)&&/quiet|noise/i.test(text);}
