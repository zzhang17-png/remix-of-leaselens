import { z } from 'zod';

export const REAL_LISTINGS_KEY = 'lease-lens-real-listings-v1';
const optionalNumber = z.preprocess(value => value === '' || value === null || value === undefined ? undefined : Number(value), z.number().finite().nonnegative().optional());
const sourceUrl = z.string().url().refine(value => {
  try { return new URL(value).protocol === 'https:'; } catch { return false; }
}, 'Source URL must use HTTPS');
export const realListingSchema = z.object({
  id: z.string().trim().min(1).max(120),
  name: z.string().trim().min(1).max(200),
  address: z.string().trim().min(1).max(300),
  neighborhood: z.string().trim().max(120).default(''),
  rent: z.preprocess(Number, z.number().finite().positive()),
  bedrooms: optionalNumber,
  bathrooms: optionalNumber,
  sqft: optionalNumber,
  source_url: sourceUrl,
  contact_email: z.preprocess(value => value === '' ? undefined : value, z.string().email().optional()),
  pet_policy: z.string().max(500).default(''),
  parking: z.string().max(500).default(''),
  notes: z.string().max(2000).default(''),
  updated_at: z.preprocess(value => value === '' ? undefined : value, z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(value => !Number.isNaN(Date.parse(value)), 'Invalid date').optional()),
});
export type RealListing = z.infer<typeof realListingSchema>;

// RFC-style quoted fields, escaped double quotes and embedded newlines.
export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [], field = '', quoted = false;
  const input = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < input.length; i++) {
    const char = input[i];
    if (char === '"') {
      if (quoted && input[i + 1] === '"') { field += '"'; i++; }
      else if (quoted || !field.length) quoted = !quoted;
      else throw new Error('Unexpected quote in CSV field.');
    } else if (char === ',' && !quoted) { row.push(field); field = ''; }
    else if ((char === '\n' || char === '\r') && !quoted) {
      if (char === '\r' && input[i + 1] === '\n') i++;
      row.push(field); if (row.some(value => value.trim())) rows.push(row);
      row = []; field = '';
    } else field += char;
  }
  if (quoted) throw new Error('A quoted CSV field was not closed.');
  row.push(field); if (row.some(value => value.trim())) rows.push(row);
  const headers = rows.shift()?.map(value => value.trim().toLowerCase()) ?? [];
  if (new Set(headers).size !== headers.length) throw new Error('CSV column names must be unique.');
  return rows.map((values, index) => {
    if (values.length !== headers.length) throw new Error(`Row ${index + 2} has ${values.length} fields; expected ${headers.length}.`);
    return Object.fromEntries(headers.map((header, index) => [header, (values[index] ?? '').trim()]));
  });
}

export function parseListingFile(text: string, filename: string): RealListing[] {
  const records: unknown = filename.toLowerCase().endsWith('.json') ? JSON.parse(text) : parseCsv(text);
  if (!Array.isArray(records) || !records.length) throw new Error('The file must contain at least one listing.');
  const ids = new Set<string>();
  return records.map((record, index) => {
    const result = realListingSchema.safeParse(record);
    if (!result.success) throw new Error(`Listing ${index + 1}: ${result.error.issues.map(issue => `${issue.path.join('.')}: ${issue.message}`).join('; ')}`);
    if (ids.has(result.data.id)) throw new Error(`Duplicate listing ID: ${result.data.id}`);
    ids.add(result.data.id);
    return result.data;
  });
}

export function gmailComposeUrl(to: string, subject: string, body: string): string {
  if (to && !z.string().email().safeParse(to).success) throw new Error('Enter a valid recipient email.');
  const params = new URLSearchParams({ view: 'cm', fs: '1', to, su: subject, body });
  return `https://mail.google.com/mail/u/0/?${params.toString()}`;
}