import { describe, expect, it } from 'vitest';
import { detectTourProposal, inquiryChecklist } from './tour-proposal';
const received = '2026-11-18T00:07:00Z';
describe('property email tour proposals', () => {
  it('detects explicit complete dates and time ranges from source sentences only', () => { expect(detectTourProposal('Your tour is November 20, 2026 from 2 PM to 3 PM.', received)).toMatchObject({ date: '2026-11-20', startTime: '14:00', endTime: '15:00', needsDateConfirmation: false, source: 'Your tour is November 20, 2026 from 2 PM to 3 PM.' }); });
  it('interprets this Friday using the email Los Angeles date and requires confirmation', () => { expect(detectTourProposal('We can offer a tour this Friday at 2 PM.', received)).toMatchObject({ date: '2026-11-20', startTime: '14:00', endTime: '', needsDateConfirmation: true }); });
  it('does not guess missing year or duration', () => { expect(detectTourProposal('A tour is available November 20 at 2 PM.', received)).toMatchObject({ date: '', startTime: '14:00', endTime: '' }); });
  it('does not interpret relative dates without an email timestamp', () => { expect(detectTourProposal('Tour tomorrow at 2 PM.', null)).toMatchObject({ date: '', startTime: '14:00' }); });
  it('does not pick between multiple alternative times', () => { expect(detectTourProposal('Tour Friday at 2 PM or Saturday at 3 PM.', received)).toBeNull(); });
  it('excludes quoted email history from detection', () => { expect(detectTourProposal('Thank you.\nOn Tuesday Alex wrote:\nTour November 20, 2026 at 2 PM.', received)).toBeNull(); });
  it('retains sent bullet questions in the verification checklist when analysis is unavailable', () => { expect(inquiryChecklist('Please confirm:\n• Current availability\n• Complete recurring fees\nIs it quiet?')).toEqual(['Current availability','Complete recurring fees','Is it quiet?']); });
});