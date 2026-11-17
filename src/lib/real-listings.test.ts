import { describe, expect, it } from 'vitest';
import { gmailComposeUrl, parseListingFile } from './real-listings';

const fixture = { id: 'test-only-1', name: 'Test Property', address: 'Test Address', rent: 2500, source_url: 'https://example.com/listing' };
describe('user-supplied real listing data', () => {
  it('imports CSV quoted addresses and leaves missing fees and facts unknown', () => {
    const [listing] = parseListingFile('id,name,address,rent,source_url,bedrooms\na,Test,"Address, City",2500,https://example.com/unit,\n', 'listings.csv');
    if (!listing) throw new Error('Expected imported listing');
    expect(listing.address).toBe('Address, City');
    expect(listing.rent).toBe(2500);
    expect(listing.bedrooms).toBeUndefined();
    expect(listing.pet_policy).toBe('');
    expect(listing).not.toHaveProperty('utilities');
  });
  it('requires a source for every listing', () => {
    expect(() => parseListingFile(JSON.stringify([{ ...fixture, source_url: '' }]), 'data.json')).toThrow('source_url');
  });
  it('rejects unsafe source links', () => {
    expect(() => parseListingFile(JSON.stringify([{ ...fixture, source_url: 'javascript:alert(1)' }]), 'data.json')).toThrow('source_url');
  });
  it('rejects invalid rents without partially importing records', () => {
    expect(() => parseListingFile(JSON.stringify([fixture, { ...fixture, id: 'b', rent: -1 }]), 'data.json')).toThrow('rent');
  });
  it('rejects duplicate IDs', () => {
    expect(() => parseListingFile(JSON.stringify([fixture, fixture]), 'data.json')).toThrow('Duplicate');
  });
  it('supports escaped quotes and line breaks in CSV fields', () => {
    const [listing] = parseListingFile('id,name,address,rent,source_url,notes\na,Test,Address,2500,https://example.com/unit,"Said ""hello""\nNext line"', 'data.csv');
    if (!listing) throw new Error('Expected imported listing');
    expect(listing.notes).toBe('Said "hello"\nNext line');
  });
  it('opens an editable Gmail draft with exact Unicode content, not a send action', () => {
    const url = new URL(gmailComposeUrl('agent@example.com', 'Inquiry — home', 'Hi! Is this available?'));
    expect(url.origin).toBe('https://mail.google.com');
    expect(url.searchParams.get('view')).toBe('cm');
    expect(url.searchParams.get('su')).toBe('Inquiry — home');
    expect(url.searchParams.get('body')).toBe('Hi! Is this available?');
  });
});