import type { Unit } from '@/lib/types';
import { useStore } from '@/lib/store';
import { COMPARE_LIMIT } from '@/lib/compare-selection';
import { moneyOrNA } from '@/lib/cost';
import { Button } from './ui';
import { Check, Plus, X } from 'lucide-react';

export function SavedCompareUnits({ units }: { units: Unit[] }) {
  const { state, toggleCompare } = useStore();
  return <ul className="divide-y divide-border" aria-label="Saved units to compare">
    {units.map(unit => {
      const selected = state.compare.includes(unit.id);
      return <li key={unit.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
        <div className="min-w-0 text-sm"><p className="font-medium">{unit.building} · {unit.unit}</p>
          <p className="text-xs text-muted-foreground">{unit.beds === 0 ? 'Studio' : `${unit.beds} bd`} · {unit.baths ?? 'Unknown'} ba · {moneyOrNA(unit.cost.rent)}</p></div>
        <Button size="sm" className="min-h-11" variant={selected ? 'secondary' : 'outline'} aria-pressed={selected}
          aria-label={`${selected ? 'Remove from compare' : 'Add to compare'}: ${unit.building} ${unit.unit}`}
          disabled={!selected && state.compare.length >= COMPARE_LIMIT} onClick={() => toggleCompare(unit.id)}>
          {selected ? <Check className="size-4" /> : <Plus className="size-4" />}{selected ? 'Selected' : 'Add to compare'}{selected && <X className="size-3" />}
        </Button>
      </li>;
    })}
  </ul>;
}