import { describe, it, expect } from 'vitest';
import { emptyMock, addVisit, verificationStatus, noiseChecklist, isNoiseVerification, mockSchema } from './mock-tools';
describe('confirmed mock actions',()=>{
 it('starts Not Verified',()=>expect(verificationStatus(emptyMock,'solana-804')).toBe('Not Verified'));
 it('saved questions remain unanswered and Questions Saved',()=>{const s={...emptyMock,items:[{id:'q',unitId:'solana-804',text:'Quiet after 8 PM?',status:'Unanswered' as const,notes:''}]};expect(verificationStatus(s,'solana-804')).toBe('Questions Saved');expect(s.items[0]?.status).toBe('Unanswered');});
 it('visit confirmation creates all seven checklist items at 8 PM and only Verification Planned',()=>{const s=addVisit(emptyMock,{id:'v',unitId:'solana-804',date:'2026-10-22',time:'20:00',notes:''});expect(s.visits[0]?.time).toBe('20:00');expect(s.items.map(x=>x.text)).toEqual(noiseChecklist);expect(s.items).toHaveLength(7);expect(s.items.every(x=>x.status==='Unanswered')).toBe(true);expect(verificationStatus(s,'solana-804')).toBe('Verification Planned');});
 it('only explicit personal confirmation yields Personally Reviewed',()=>expect(verificationStatus({...emptyMock,reviewed:['solana-804']},'solana-804')).toBe('Personally Reviewed'));
 it('editing visit does not duplicate checklist',()=>{const v={id:'v',unitId:'solana-804',date:'2026-10-22',time:'20:00',notes:''};expect(addVisit(addVisit(emptyMock,v),v).items).toHaveLength(7);});
 it('draft storage contains no email sent or recipient fields',()=>{const s=mockSchema.parse({...emptyMock,drafts:[{id:'d',unitId:'solana-804',subject:'Noise question',body:'Hello',created:'2026-10-20'}]});expect(s.drafts[0]).not.toHaveProperty('sent');expect(verificationStatus(s,'solana-804')).toBe('Not Verified');});
 it('recognizes the exact text and voice noise scenarios',()=>{expect(isNoiseVerification('Is Solana Court 804 definitely quiet at night?')).toBe(true);expect(isNoiseVerification('Is Solana Court 804 quiet at night?')).toBe(true);expect(isNoiseVerification('Find a sunny apartment')).toBe(false);});
});
