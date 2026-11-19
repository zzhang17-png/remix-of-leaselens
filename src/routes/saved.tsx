import { createFileRoute, Link } from '@tanstack/react-router';
import { useStore } from '@/lib/store';
import { units, REAL_DATA_ENABLED } from '@/lib/data';
import { UnitCard } from '@/components/UnitCard';
import { BuildingCard } from '@/components/BuildingCard';
import { groupUnitsByBuilding } from '@/lib/real-data/grouping';
import { Heart } from 'lucide-react';
import { Button } from '@/components/ui';
import { SavedCompareUnits } from '@/components/SavedCompareUnits';
import { canCompareSelected } from '@/lib/saved-compare';
import { COMPARE_LIMIT } from '@/lib/compare-selection';
export const Route=createFileRoute('/saved')({head:()=>({meta:[{title:'Saved apartments — Lease Lens'},{name:'description',content:'Your locally saved fictional apartment shortlist.'},{property:'og:title',content:'Saved apartments — Lease Lens'},{property:'og:description',content:'Keep your favorite homes together.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary_large_image'}]}),component:Saved});
function Saved() {
  const { state } = useStore();
  const saved = units.filter(u => state.saved.some(s => s.unitId === u.id));
  const savedBuildingGroups = REAL_DATA_ENABLED ? groupUnitsByBuilding(units.filter(u => u.buildingId !== undefined && state.savedBuildings.includes(u.buildingId))) : [];
  return <div className="space-y-5">
    <header className="flex flex-wrap items-center justify-between gap-2"><h1 className="text-2xl font-semibold">Saved homes</h1><span className="text-sm text-muted-foreground">{saved.length} saved units · {savedBuildingGroups.length} saved buildings</span></header>
    <div className="flex flex-wrap items-center justify-between gap-3 border-y border-border py-3">
      <p className="text-sm" role="status">{state.compare.length} of {COMPARE_LIMIT} selected for comparison</p>
      {canCompareSelected(state.compare) ? <Link to="/compare" className="inline-flex min-h-11 items-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground">Compare selected</Link> : <Button className="min-h-11" disabled>Compare selected</Button>}
    </div>
    {savedBuildingGroups.length ? <section aria-label="Saved buildings" className="space-y-3"><h2 className="font-semibold">Saved buildings</h2><div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">{savedBuildingGroups.map(g => <BuildingCard key={g.buildingId} group={g} savedCompareControls={<details><summary className="min-h-11 cursor-pointer content-center text-sm font-medium text-primary">Add to compare · choose a unit</summary><SavedCompareUnits units={g.units} /></details>} />)}</div></section> : null}
    {saved.length ? <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">{saved.map(u => <UnitCard key={u.id} unit={u} savedCompare />)}</div> : savedBuildingGroups.length ? null : <div className="py-20 text-center"><Heart className="mx-auto mb-4 size-12 text-primary" /><h2 className="font-semibold">A place for your favorites.</h2><Link to="/" className="mt-4 inline-block text-primary">Discover apartments →</Link></div>}
    <Link to="/my-space" search={{ section: 'tours' }} className="block text-sm text-primary">Tours &amp; Notes →</Link>
  </div>;
}
