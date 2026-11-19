import { z } from 'zod';
import type { Unit } from './types';
import { listingUncertainties } from './search-guidance';

export const DEMO_FROM = 'leaselens.demo@gmail.com';
export const TEST_RECIPIENT = 'Siningn2s4@gmail.com';
export const gmailSendSchema = z.object({
  requestId: z.string().uuid(), unitId: z.string().min(1).max(200),
  to: z.string().trim().email().max(254).refine(v => v.toLowerCase() === TEST_RECIPIENT.toLowerCase(), 'Controlled test: use Siningn2s4@gmail.com. No leasing-office address has been verified.'),
  subject: z.string().trim().min(1).max(200).refine(v => !/[\r\n]/.test(v), 'Subject must be a single line.'),
  body: z.string().trim().min(1).max(10000), confirmed: z.literal(true),
});
export type GmailSendInput = z.infer<typeof gmailSendSchema>;
export function gmailInquiry(unit: Unit) {
  const missing = listingUncertainties(unit);
  return { to: TEST_RECIPIENT, subject: `LeaseLens controlled test — ${unit.building} ${unit.unit}`, body: `Hello,\n\nThis is a controlled LeaseLens test inquiry about ${unit.building}, Unit ${unit.unit}. This address is a test recipient, not a verified leasing office.\n\nCould you please confirm:\n${[...missing, 'Current availability and tour times', 'Complete recurring fees', 'Nighttime noise conditions'].map(s => `• ${s}`).join('\n')}\n\nThank you!` };
}
const base64 = (s: string) => btoa(Array.from(new TextEncoder().encode(s), b => String.fromCharCode(b)).join(''));
export function rawGmail(input: GmailSendInput) {
  const d = gmailSendSchema.parse(input);
  const subject = /^[\x00-\x7F]*$/.test(d.subject) ? d.subject : `=?UTF-8?B?${base64(d.subject)}?=`;
  return base64([`From: ${DEMO_FROM}`, `To: ${d.to}`, `Subject: ${subject}`, `Message-ID: <${d.requestId}@leaselens.demo>`, 'MIME-Version: 1.0', 'Content-Type: text/plain; charset=UTF-8', '', d.body].join('\r\n')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export type GmailReceipt = { id: string; unit_id: string; recipient: string; subject: string; body: string; status: string; gmail_message_id: string | null; gmail_thread_id: string | null; sent_at: string | null; timestamp_source: string | null; error: string | null };
export function safeGmailError(text: string, secrets: string[]) {
  let result = 'Gmail request failed.';
  try { const d = JSON.parse(text); if (typeof d.error?.message === 'string') result = d.error.message; else if (typeof d.message === 'string') result = d.message; } catch { /* Do not expose unstructured provider content. */ }
  for (const secret of secrets) if (secret) result = result.split(secret).join('[redacted]');
  return result.replace(/std_\S+|Bearer\s+\S+|eyJ[\w.-]+/g, '[redacted]').slice(0, 400);
}