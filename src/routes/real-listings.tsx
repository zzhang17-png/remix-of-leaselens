import { createFileRoute, Link } from '@tanstack/react-router';
import { useEffect, useRef, useState } from 'react';
import { Upload, Download, Building2, ExternalLink, Mail, Trash2, Search } from 'lucide-react';
import { Button, Input } from '@/components/ui';
import { REAL_LISTINGS_KEY, parseListingFile, gmailComposeUrl, type RealListing } from '@/lib/real-listings';

export const Route = createFileRoute('/real-listings')({
  head: () => ({ meta: [
    { title: 'Your real apartment listings — Lease Lens' },
    { name: 'description', content: 'Upload your own sourced apartment listings, review provided facts and prepare Gmail inquiries without changing demo homes.' },
    { property: 'og:title', content: 'Your real listings — Lease Lens' },
    { property: 'og:description', content: 'A separate directory for your user-supplied, sourced apartment data.' },
    { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary_large_image' },
  ] }), component: RealListings,
});

function RealListings() {
  const [listings, setListings] = useState<RealListing[]>([]);
  const [pending, setPending] = useState<RealListing[] | null>(null);
  const [notice, setNotice] = useState('');
  const [query, setQuery] = useState('');
  const [budget, setBudget] = useState('');
  const file = useRef<HTMLInputElement>(null);
  useEffect(() => {
    try { const stored = localStorage.getItem(REAL_LISTINGS_KEY); if (stored) setListings(parseListingFile(stored, 'saved.json')); }
    catch { setNotice('Saved listings could not be restored. Please upload your source file again.'); }
  }, []);
  function save(next: RealListing[]) {
    try { localStorage.setItem(REAL_LISTINGS_KEY, JSON.stringify(next)); setListings(next); setPending(null); setNotice(next.length ? `${next.length} supplied listings saved in this browser.` : 'Imported listings cleared. Demo apartments are unchanged.'); }
    catch { setNotice('Could not save listings in this browser. No changes were made.'); }
  }
  async function upload(selected?: File) {
    if (!selected) return;
    setPending(null); setNotice('');
    try {
      if (!/\.(csv|json)$/i.test(selected.name)) throw new Error('Choose a CSV or JSON file.');
      const records = parseListingFile(await selected.text(), selected.name);
      setPending(records);
    } catch (error) { setNotice(error instanceof Error ? error.message : 'Could not read the listing file.'); }
    finally { if (file.current) file.current.value = ''; }
  }
  function template() {
    const headers = 'id,name,address,neighborhood,rent,bedrooms,bathrooms,sqft,source_url,contact_email,pet_policy,parking,notes,updated_at\n';
    const url = URL.createObjectURL(new Blob([headers], { type: 'text/csv' }));
    const anchor = document.createElement('a'); anchor.href = url; anchor.download = 'lease-lens-listings-template.csv'; anchor.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const shown = listings.filter(listing => `${listing.name} ${listing.address} ${listing.neighborhood}`.toLowerCase().includes(query.toLowerCase()) && (!budget || listing.rent <= Number(budget)));
  return <div className="mx-auto max-w-6xl space-y-6">
    <header className="space-y-4 border-b border-border pb-6"><div className="flex items-center gap-3"><Building2 className="size-8 text-primary" /><h1 className="text-3xl font-semibold">Your real listings</h1></div><p className="max-w-2xl text-sm text-muted-foreground">Your source data, separate from the fictional demo homes. Upload only listings you have permission to use; availability and provided facts are not independently verified.</p><div className="flex flex-wrap gap-3"><Button onClick={() => file.current?.click()}><Upload className="size-4" />Upload CSV or JSON</Button><Button variant="outline" onClick={template}><Download className="size-4" />Blank CSV template</Button><Button variant="ghost" disabled={!listings.length} onClick={() => { if (window.confirm('Clear your imported listings? Demo homes will not change.')) save([]); }}><Trash2 className="size-4" />Clear imported listings</Button></div><input ref={file} type="file" accept=".csv,.json" className="hidden" aria-label="Upload listing file" onChange={event => void upload(event.target.files?.[0])} /><p className="text-xs text-muted-foreground">Required fields: id, name, address, rent, source_url (HTTPS). Other template fields are optional. Saved only in this browser; not synced to your account.</p><p className="text-xs text-muted-foreground">Imported homes are not yet part of Ask Lease Lens, the demo map, cost simulation or Compare. Unknown fees and sunlight stay unknown.</p></header>
    {notice && <p role="status" className="break-words border-l-2 border-primary pl-3 text-sm">{notice}</p>}
    {pending && <section className="space-y-4 border-y border-border py-5"><h2 className="text-xl font-semibold">Ready to import {pending.length} listings</h2><p className="text-sm text-muted-foreground">{pending.slice(0, 3).map(listing => listing.name).join(' · ')}{pending.length > 3 ? ' …' : ''}</p><p className="text-sm">Confirming replaces your previously imported list. The demo apartments and your manual selections remain unchanged.</p><div className="flex gap-3"><Button onClick={() => save(pending)}>Confirm import</Button><Button variant="ghost" onClick={() => setPending(null)}>Cancel</Button></div></section>}
    {!listings.length ? <section className="py-12 text-center"><Building2 className="mx-auto mb-4 size-12 text-muted-foreground" /><h2 className="text-xl font-semibold">No real listings uploaded yet</h2><p className="mx-auto mt-3 max-w-lg text-sm text-muted-foreground">Upload your listing spreadsheet as CSV, or a JSON array. Every property needs a source link so you can check it directly.</p></section> : <><div className="flex flex-col gap-3 sm:flex-row"><div className="relative flex-1"><Search className="absolute left-3 top-3 size-4 text-muted-foreground" /><Input className="pl-9" aria-label="Search real listings" placeholder="Property, address or neighborhood" value={query} onChange={event => setQuery(event.target.value)} /></div><Input className="sm:max-w-52" type="number" min="0" aria-label="Maximum base rent" placeholder="Maximum base rent" value={budget} onChange={event => setBudget(event.target.value)} /></div><p className="text-sm text-muted-foreground">{shown.length} of {listings.length} supplied listings · Base rent only, additional costs unknown</p><div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">{shown.map(listing => <article key={listing.id} className="min-w-0 space-y-4 rounded-lg border border-border bg-card p-5"><div className="flex items-center gap-2 text-xs text-primary"><Building2 className="size-4" />User-supplied · Not independently verified</div><h2 className="break-words text-xl font-semibold">{listing.name}</h2><p className="break-words text-sm text-muted-foreground">{listing.address}{listing.neighborhood && ` · ${listing.neighborhood}`}</p><p className="text-2xl font-semibold">${listing.rent.toLocaleString()}<span className="ml-1 text-sm font-normal text-muted-foreground">/ month base rent</span></p><dl className="space-y-2 text-sm"><div>Bedrooms: {listing.bedrooms ?? 'Not provided'} · Bathrooms: {listing.bathrooms ?? 'Not provided'}</div><div>Size: {listing.sqft === undefined ? 'Not provided' : `${listing.sqft.toLocaleString()} sq ft`}</div><div className="break-words">Pets: {listing.pet_policy || 'Not provided'}</div><div className="break-words">Parking: {listing.parking || 'Not provided'}</div><div>Source updated: {listing.updated_at || 'Not provided'}</div></dl>{listing.notes && <p className="whitespace-pre-wrap break-words text-sm">{listing.notes}</p>}<div className="flex flex-wrap gap-3 border-t border-border pt-4"><a href={listing.source_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-sm font-medium text-primary">Check source<ExternalLink className="size-4" /></a>{listing.contact_email && <a href={gmailComposeUrl(listing.contact_email, `Inquiry about ${listing.name}`, `Hello,\n\nI'm interested in ${listing.name} at ${listing.address}: ${listing.source_url}\n\nCould you confirm current availability, total monthly costs and lease terms?\n\nThank you!`)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-sm font-medium text-primary"><Mail className="size-4" />Draft in Gmail</a>}</div></article>)}</div>{!shown.length && <p className="py-10 text-center text-muted-foreground">No supplied listings match these filters.</p>}</>}
    <footer className="border-t border-border pt-5"><Link to="/gmail-extension" className="inline-flex items-center gap-2 text-sm font-medium text-primary"><Mail className="size-4" />Gmail Companion extension<ExternalLink className="size-4" /></Link></footer>
  </div>;
}