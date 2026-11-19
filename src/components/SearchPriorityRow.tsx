import { useState } from 'react';
import { Plus, ChevronDown } from 'lucide-react';
import { importanceLabels, priorityItems, type Importance } from '@/lib/search-priorities';
import { destinationRequests, joinDestinations, MAX_DESTINATIONS } from '@/lib/multi-proximity';
import type { SearchCriteria } from '@/lib/apartment-search';
import { Button, Field, Input, Select } from './ui';

export function SearchPriorityRow({ criteria: c, onChange, disabled, addOnly = false }: { criteria: SearchCriteria; onChange: (next: SearchCriteria) => void; disabled: boolean; addOnly?: boolean }) {
  const [active, setActive] = useState('');
  const [adding, setAdding] = useState(false);
  const [kind, setKind] = useState('beds');
  const [value, setValue] = useState('2');
  const add = () => {
    let next = { ...c };
    if (kind === 'beds' || kind === 'baths' || kind === 'budget' || kind === 'minSize') {
      const n = Number(value); if (!Number.isFinite(n) || n < 0 || ((kind === 'beds' || kind === 'baths') && n > 10)) return;
      next = { ...next, [kind]: n };
    } else if (kind === 'location') next.location = value.trim();
    else if (kind === 'proximity') { if (!value.trim()) return; const destinations = destinationRequests(next.proximity); if (destinations.length >= MAX_DESTINATIONS) return; next.proximity = joinDestinations([...destinations, { destination: value.trim(), radiusMi: 1, mode: 'near' }]); next.importance = { ...next.importance, [destinations.length ? `destination:${value.trim()}` : 'proximity']: 'flexible' }; }
    else if (kind === 'pet') next.pet = 'pet-friendly';
    else if (kind === 'parking') next.parking = true;
    else next.amenities = [...new Set([...next.amenities, kind])];
    onChange(next); setAdding(false);
  };
  return <section aria-label="Your priorities" className="border-y border-border py-3">
    <div className="flex flex-wrap items-center gap-2">{!addOnly && <h2 className="mr-1 text-sm font-semibold">Your priorities</h2>}
      {!addOnly && priorityItems(c).map(item => <div key={item.key} className="relative">
        <Button variant="secondary" size="sm" disabled={disabled} aria-expanded={active === item.key} onClick={() => setActive(active === item.key ? '' : item.key)} className="h-auto min-h-9 max-w-full flex-wrap whitespace-normal rounded-full py-1.5 text-left">{item.label}<span className="text-xs font-normal">· {importanceLabels[item.importance]}</span><ChevronDown className="size-3"/></Button>
        {active === item.key && <div className="absolute left-0 top-full z-20 mt-1 w-60 rounded-lg border border-border bg-card p-2 shadow-float" role="menu" aria-label={`${item.label} importance`}>
          {(['must', 'high', 'flexible'] as Importance[]).map(importance => <Button key={importance} role="menuitem" variant={importance === item.importance ? 'secondary' : 'ghost'} className="h-auto w-full flex-col items-start whitespace-normal py-2 text-left" onClick={() => { onChange({ ...c, importance: { ...c.importance, [item.key]: importance } }); setActive(''); }}><span>{importanceLabels[importance]}</span><span className="text-xs font-normal text-muted-foreground">{importance === 'must' ? 'Required for a confirmed match' : importance === 'high' ? 'Affects ranking' : 'Optional preference'}</span></Button>)}
        </div>}
      </div>)}
      <Button variant="ghost" size="sm" disabled={disabled} onClick={() => setAdding(!adding)} aria-expanded={adding}><Plus className="size-4"/>Add preference</Button>
    </div>
    {adding && <div className="mt-3 flex flex-wrap items-end gap-2"><Field label="Preference"><Select aria-label="Preference type" value={kind} onChange={e => { setKind(e.target.value); setValue(e.target.value === 'beds' ? '2' : ''); }}>{[['beds','Bedrooms'],['baths','Bathrooms'],['budget','Budget'],['minSize','Minimum size'],['location','Neighborhood'],['proximity','Near a destination'],['pet','Pet-friendly'],['parking','Parking'],['Gym','Gym'],['Pool','Pool'],['Balcony','Balcony'],['In-unit laundry','In-unit laundry'],['Air conditioning','Air conditioning']].map(([key,label]) => <option key={key} value={key}>{label}</option>)}</Select></Field>{['beds','baths','budget','minSize','location','proximity'].includes(kind) && <Field label="Value"><Input aria-label="Preference value" value={value} onChange={e => setValue(e.target.value)} type={['beds','baths','budget','minSize'].includes(kind) ? 'number' : 'text'}/></Field>}<Button size="sm" onClick={add}>Add</Button></div>}
  </section>;
}