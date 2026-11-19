import { describe, it, expect } from 'vitest';
import { gmailSendSchema, rawGmail, TEST_RECIPIENT, safeGmailError } from './gmail-send';
const input = { requestId: 'd3e79d54-9675-4ae7-8087-f626dbb72184', unitId: 'test-apartment', to: TEST_RECIPIENT, subject: 'Apartment inquiry — Eden', body: 'Please confirm pet fees.', confirmed: true as const };
describe('confirmed controlled Gmail sending', () => {
  it('requires explicit confirmation', () => expect(gmailSendSchema.safeParse({ ...input, confirmed: false }).success).toBe(false));
  it('allows only the user-designated test recipient', () => { expect(gmailSendSchema.parse(input).to).toBe('Siningn2s4@gmail.com'); expect(gmailSendSchema.safeParse({ ...input, to: 'other@gmail.com' }).success).toBe(false); });
  it('rejects invalid recipient addresses', () => expect(gmailSendSchema.safeParse({ ...input, to: 'not-email' }).success).toBe(false));
  it('blocks header injection', () => expect(gmailSendSchema.safeParse({ ...input, subject: 'Inquiry\r\nBcc: other@gmail.com' }).success).toBe(false));
  it('encodes UTF-8 and the dedicated From identity', () => { const decoded = atob(rawGmail(input).replace(/-/g, '+').replace(/_/g, '/')); expect(decoded).toContain('From: leaselens.demo@gmail.com'); expect(decoded).toContain('Subject: =?UTF-8?B?'); expect(decoded).toContain(input.requestId); });
  it('redacts credentials from Gmail failures', () => expect(safeGmailError(JSON.stringify({ error: { message: 'secret-value' } }), ['secret-value'])).toBe('[redacted]'));
});