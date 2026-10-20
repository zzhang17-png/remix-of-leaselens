import { z } from 'zod';
export const MOCK_KEY = 'lease-lens-demo-tools-v1';
export const questionStatuses = ['Unanswered', 'Answered', 'Needs Follow-Up'] as const;
const draft = z.object({id:z.string(),unitId:z.string(),subject:z.string(),body:z.string(),created:z.string()});
const visit = z.object({id:z.string(),unitId:z.string(),date:z.string(),time:z.string(),notes:z.string()});
const item = z.object({id:z.string(),unitId:z.string(),text:z.string(),status:z.enum(questionStatuses),notes:z.string()});
export const mockSchema = z.object({drafts:z.array(draft),visits:z.array(visit),items:z.array(item),reviewed:z.array(z.string())});
export type MockState=z.infer<typeof mockSchema>;
export type Draft=z.infer<typeof draft>;
export type Visit=z.infer<typeof visit>;
export type CheckItem=z.infer<typeof item>;
export const emptyMock:MockState={drafts:[],visits:[],items:[],reviewed:[]};
export const noiseChecklist=['Check traffic noise near the building','Listen for noise from neighboring units','Evaluate bedroom noise levels','Check hallway and elevator noise','Inspect window sound insulation','Ask about building quiet hours','Record observations'];
export function verificationStatus(state:MockState,unitId:string){
  if(state.reviewed.includes(unitId))return 'Personally Reviewed';
  if(state.visits.some(v=>v.unitId===unitId))return 'Verification Planned';
  if(state.items.some(i=>i.unitId===unitId))return 'Questions Saved';
  return 'Not Verified';
}
export function addVisit(state:MockState,visit:Visit):MockState{
  const existing=state.items.filter(i=>i.unitId===visit.unitId).map(i=>i.text);
  return {...state,visits:[...state.visits.filter(v=>v.id!==visit.id),visit],items:[...state.items,...noiseChecklist.filter(text=>!existing.includes(text)).map((text,i)=>({id:`${visit.id}-check-${i}`,unitId:visit.unitId,text,status:'Unanswered' as const,notes:''}))]};
}
export function isNoiseVerification(text:string){return /solana/i.test(text)&&/quiet|noise/i.test(text);}
