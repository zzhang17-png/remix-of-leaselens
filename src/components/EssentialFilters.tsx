import { LOCATION_OPTIONS } from '@/lib/locations';
import type { SearchCriteria } from '@/lib/apartment-search';
import type { ReactNode } from 'react';

export type Essentials = Pick<SearchCriteria, 'location' | 'budget' | 'beds' | 'pet'>;
const cls = 'min-h-9 rounded-lg border border-input bg-background px-2 text-sm';

/** Location, budget, bedrooms and pets: always visible, always editable. */
export function EssentialFilters({ value, onChange, disabled, showLocation = true, trailing }: { value: Essentials; onChange: (next: Essentials) => void; disabled?: boolean; showLocation?: boolean; trailing?: ReactNode }) {
  return <fieldset disabled={disabled} aria-label="Essential filters" className="flex flex-wrap items-end gap-2">
    {showLocation && <label className="grid gap-1 text-xs font-medium text-muted-foreground">Location
      <select aria-label="Location" className={cls} value={value.location} onChange={e => onChange({ ...value, location: e.target.value })}>
        <option value="">Any location</option>
        {!LOCATION_OPTIONS.includes(value.location as never) && value.location && <option value={value.location}>{value.location}</option>}
        {LOCATION_OPTIONS.map(l => <option key={l} value={l}>{l}</option>)}
      </select></label>}
    <label className="grid gap-1 text-xs font-medium text-muted-foreground">Monthly budget ($)
      <input aria-label="Monthly budget ($)" type="number" min={0} step={50} placeholder="No max" className={`${cls} w-28`} value={value.budget ?? ''} onChange={e => onChange({ ...value, budget: e.target.value ? Number(e.target.value) : null })}/></label>
    <label className="grid gap-1 text-xs font-medium text-muted-foreground">Bedrooms
      <select aria-label="Bedrooms" className={cls} value={value.beds === null ? 'any' : String(value.beds)} onChange={e => onChange({ ...value, beds: e.target.value === 'any' ? null : Number(e.target.value) })}>
        <option value="any">Any</option><option value="0">Studio</option><option value="1">1</option><option value="2">2</option><option value="3">3</option>
        {value.beds !== null && value.beds > 3 && <option value={String(value.beds)}>{value.beds}</option>}
      </select></label>
    <label className="grid gap-1 text-xs font-medium text-muted-foreground">Pets
      <select aria-label="Pets" className={cls} value={value.pet} onChange={e => onChange({ ...value, pet: e.target.value as Essentials['pet'] })}>
        <option value="any">No preference</option><option value="pet-friendly">Pet-friendly</option><option value="dogs">Dogs</option><option value="cats">Cats</option>
      </select></label>
    {trailing}
  </fieldset>;
}

/** Turns chosen filters into plain words the existing parser already understands. */
export function essentialsToText(e: Essentials) {
  const parts: string[] = [];
  if (e.pet === 'pet-friendly') parts.push('pet-friendly'); if (e.pet === 'dogs') parts.push('dog-friendly'); if (e.pet === 'cats') parts.push('cat-friendly');
  if (e.beds !== null) parts.push(e.beds === 0 ? 'studio' : `${e.beds} bedroom`);
  let t = parts.length ? `${parts.join(' ')} apartment` : '';
  if (e.location) t += ` in ${e.location}`;
  if (e.budget !== null) t += ` under $${e.budget}`;
  return t.trim();
}
