import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { emptyCriteria, type SearchCriteria } from '@/lib/apartment-search';
import { priorityItems, removePreference, type Importance } from '@/lib/search-priorities';
import { destinationRequests, joinDestinations } from '@/lib/multi-proximity';
import { Button, Input, Select } from './ui';
import { SearchPriorityRow } from './SearchPriorityRow';

export function SearchPrioritiesPanel({ criteria, disabled, onApply }: { criteria: SearchCriteria; disabled: boolean; onApply: (c: SearchCriteria) => void }) {
  const [draft, setDraft] = useState(criteria);
  useEffect(() => setDraft(criteria), [criteria]);
  const setValue = (key: string, value: string) => {
    if (key === 'proximity' || key.startsWith('destination:')) {
      const target = key === 'proximity' ? draft.proximity?.destination : key.slice(12);
      const rules = destinationRequests(draft.proximity).map(r => r.destination === target ? { ...r, destination: value } : r);
      const importance = { ...draft.importance };
      if (key !== 'proximity') { importance[`destination:${value}`] = importance[key] ?? 'flexible'; delete importance[key]; }
      setDraft({ ...draft, importance, proximity: joinDestinations(rules) });
    } else if (key.startsWith('amenity:')) {
      const importance = { ...draft.importance, [`amenity:${value}`]: draft.importance?.[key] ?? 'must' };
      delete importance[key];
      setDraft({ ...draft, importance, amenities: draft.amenities.map(a => a === key.slice(8) ? value : a) });
    } else setDraft({ ...draft, [key]: ['budget', 'beds', 'baths', 'minSize'].includes(key) ? Number(value) : key === 'parking' ? value === 'true' : value });
  };
  return <section aria-label="Edit priorities" className="space-y-3">
    {priorityItems(draft).map(item => {
      const value = item.key === 'proximity' ? draft.proximity?.destination ?? '' : item.key.startsWith('destination:') ? item.key.slice(12) : item.key.startsWith('amenity:') ? item.key.slice(8) : String(draft[item.key as keyof SearchCriteria] ?? '');
      return <div key={item.key} className="grid grid-cols-[minmax(0,1fr)_140px_40px] items-end gap-2 border-b border-border pb-3">
        <label className="grid min-w-0 gap-1 text-xs text-muted-foreground"><span>{item.key.startsWith('destination:') || item.key === 'proximity' ? 'Nearby place' : item.key.startsWith('amenity:') ? 'Amenity' : item.key === 'budget' ? 'Maximum budget' : item.key === 'pet' ? 'Pet policy' : item.key === 'beds' ? 'Bedrooms' : item.key}</span>
          {item.key === 'pet' ? <Select aria-label="Priority pet policy" value={value} onChange={e => setValue(item.key, e.target.value)}><option value="pet-friendly">Pets allowed</option><option value="cats">Cats allowed</option><option value="dogs">Dogs allowed</option></Select> : item.key === 'parking' ? <Select aria-label="Priority parking" value={value} onChange={e => setValue(item.key, e.target.value)}><option value="true">Parking required</option><option value="false">No preference</option></Select> : item.key === 'sunlight' ? <Select aria-label="Priority sunlight" value={value} onChange={e => setValue(item.key, e.target.value)}><option value="bright">Bright</option><option value="morning">Morning</option><option value="afternoon">Afternoon</option></Select> : <Input aria-label={`Priority ${item.key}`} type={['budget', 'beds', 'baths', 'minSize'].includes(item.key) ? 'number' : 'text'} min={0} value={value} onChange={e => setValue(item.key, e.target.value)}/>}
          {(item.key === 'proximity' || item.key.startsWith('destination:')) && item.importance === 'must' && <label className="grid gap-1">Maximum straight-line distance (miles)<Input aria-label={`Maximum distance to ${value}`} type="number" min={0.1} max={100} step={0.1} value={destinationRequests(draft.proximity).find(r => r.destination === value)?.radiusMi ?? 1} onChange={e => { const radiusMi = Number(e.target.value); if (radiusMi > 0 && radiusMi <= 100) setDraft({ ...draft, proximity: joinDestinations(destinationRequests(draft.proximity).map(r => r.destination === value ? { ...r, radiusMi, mode: 'near' } : r)) }); }}/></label>}
        </label>
        <Select aria-label={`${item.label} priority`} value={item.importance} disabled={disabled} onChange={e => setDraft({ ...draft, importance: { ...draft.importance, [item.key]: e.target.value as Importance } })}><option value="must">Must-have</option><option value="high">High preference</option><option value="flexible">Nice-to-have</option></Select>
        <Button variant="ghost" aria-label={`Remove ${item.label}`} disabled={disabled} className="size-10 p-0" onClick={() => setDraft(removePreference(draft, item.key))}><X className="size-4"/></Button>
      </div>;
    })}
    <SearchPriorityRow criteria={draft} disabled={disabled} onChange={setDraft} addOnly/>
    <div className="flex gap-2"><Button disabled={disabled || destinationRequests(draft.proximity).some(r => !r.destination.trim()) || draft.amenities.some(a => !a.trim())} onClick={() => onApply(draft)}>Apply priorities</Button><Button variant="outline" disabled={disabled} onClick={() => { setDraft(emptyCriteria); onApply(emptyCriteria); }}>Clear all</Button></div>
  </section>;
}