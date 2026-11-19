import { useState } from 'react';
import { X } from 'lucide-react';
import { Button, Input } from './ui';
import { AMENITY_GROUPS, amenityGroup } from '@/lib/discover-amenities';

export function AmenityChecklist({ options, selected, onChange }: { options: string[]; selected: string[]; onChange: (selected: string[]) => void }) {
  const [query, setQuery] = useState('');
  const visible = options.filter(option => option.toLowerCase().includes(query.trim().toLowerCase()));
  return <section aria-label="Amenities" className="min-w-0 space-y-2 md:col-span-2">
    <h3 className="text-xs font-medium uppercase text-muted-foreground">Amenities</h3>
    <Input aria-label="Search amenities" placeholder="Search amenities…" value={query} onChange={event => setQuery(event.target.value)}/>
    {selected.length > 0 && <div aria-label="Selected amenities" className="flex flex-wrap gap-1.5">{selected.map(label => <Button key={label} size="sm" variant="secondary" className="h-auto max-w-full whitespace-normal py-1 text-left" aria-label={`Remove ${label}`} onClick={() => onChange(selected.filter(item => item !== label))}>{label}<X className="size-3 shrink-0"/></Button>)}</div>}
    <div className="max-h-56 overflow-y-auto rounded-lg border border-border bg-card p-3" aria-label="Amenity choices">
      {AMENITY_GROUPS.map(group => { const labels = visible.filter(label => amenityGroup(label) === group); return labels.length ? <fieldset key={group} className="mb-3 last:mb-0"><legend className="mb-1 text-xs font-semibold text-muted-foreground">{group}</legend>{labels.map(label => <label key={label} className="flex items-start gap-2 py-1 text-sm"><input type="checkbox" className="mt-1 shrink-0 accent-primary" checked={selected.includes(label)} onChange={event => onChange(event.target.checked ? [...selected, label] : selected.filter(item => item !== label))}/><span>{label}</span></label>)}</fieldset> : null; })}
      {!visible.length && <p className="text-sm text-muted-foreground">No amenities found.</p>}
    </div>
  </section>;
}