import { Link } from '@tanstack/react-router';
import { Heart, MapPin } from 'lucide-react';
import { SafeImage } from './SafeImage';
import { Button } from './ui';
import { useStore } from '@/lib/store';
import { moneyOrNA } from '@/lib/cost';
import { bedLabel, bathLabel, buildingKeyOf, groupUnitsByBuilding } from '@/lib/real-data/grouping';
import { coverImageFor } from '@/lib/real-data/cover-images';
import { mustHaveGaps, priorityItems, priorityEvidence } from '@/lib/search-priorities';
import type { SearchCriteria } from '@/lib/apartment-search';
import { proximityCardSummary } from '@/lib/search-proximity';
import type { BuildingMatchInput } from './BuildingCard';

export function SearchBuildingCards({ matches, criteria, dedicated }: { matches: BuildingMatchInput[]; criteria: SearchCriteria; dedicated: boolean }) {
  const { state, isBuildingSaved, toggleSavedBuilding } = useStore();
  return <div className="space-y-4">{groupUnitsByBuilding(matches.map(m => m.unit)).map(group => {
    const ms = matches.filter(m => buildingKeyOf(m.unit) === group.buildingId);
    const best = ms.reduce((a,b) => a.score >= b.score ? a : b);
    const gaps = mustHaveGaps(best.unit, criteria, state.costAssumptions, best.proximity);
    const alternatives = best.alternativeReasons ?? [];
    const cover = coverImageFor(group.buildingId);
    const scored = priorityItems(criteria).filter(item => priorityEvidence(best.unit, criteria, item.key, state.costAssumptions, best.proximity) !== 'unknown');
    return <article key={group.buildingId} aria-label={`${group.building} search result`} className="overflow-hidden rounded-lg border border-border bg-card shadow-card md:grid md:grid-cols-[300px_minmax(0,1fr)]">
      <div className="relative h-[200px] w-full md:h-[220px] md:w-[300px]">
        <SafeImage src={group.photo} alt={cover?.alt ?? `${group.building} listing image`} className="h-full w-full object-cover" loading="lazy"/>
        <span className="absolute left-3 top-3 rounded-full bg-card px-2 py-1 text-xs text-muted-foreground">{best.unit.dataSource === 'official' ? 'Official listing' : 'Demo Data'}</span>
        {cover?.kind === 'rendering' && <span className="absolute bottom-3 left-3 rounded bg-card px-2 py-1 text-xs text-concern">Rendering, not a photo</span>}
      </div>
      <div className="min-w-0 space-y-3 p-4">
        <div><h3 className="text-lg font-semibold">{group.building}</h3><p className="text-sm text-muted-foreground">{group.neighborhood}</p>{group.address && <p className="text-xs text-muted-foreground">{group.address}</p>}</div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1"><p className="text-lg font-semibold">From {moneyOrNA(group.fromRent)} <span className="text-xs font-normal text-muted-foreground">base rent / month</span></p><p className="text-sm text-muted-foreground">{bedLabel(group.bedTypes)} · {bathLabel(group.bathTypes)}</p></div>
        {(gaps.length > 0 || alternatives.length > 0) && <div className="space-y-1 text-xs text-concern" aria-label="Must-have verification"><p className="font-semibold">Possible alternative — not a confirmed full match</p>{gaps.map(gap => <p key={gap.key}>{gap.key === 'pet' && gap.message.includes('unverified') ? 'Pet policy needs confirmation.' : gap.message}</p>)}{alternatives.map(reason => <p key={reason}>{reason}</p>)}</div>}
        {best.proximity && <div aria-label="Nearby destinations" className="space-y-2">{(best.proximity.assessments ?? [best.proximity]).map((assessment, index) => <div key={assessment.destination ?? index} className="flex items-start gap-2 bg-secondary/45 p-3 text-sm"><MapPin className="mt-0.5 size-4 shrink-0 text-primary"/><div><p className="font-semibold">{proximityCardSummary(assessment, assessment.destination ?? criteria.proximity?.destination ?? 'Destination')}</p><p className="text-xs text-muted-foreground">{assessment.status === 'confirmed' ? 'Within your distance preference' : assessment.status === 'unmet' ? 'Outside your preferred distance' : 'Proximity preference unverified'}{'distanceMi' in assessment ? ` · ${assessment.label}` : ''}</p></div></div>)}</div>}
        <p className="text-sm"><span className="font-medium">Why it matches: </span><span className="text-muted-foreground">{best.reasons.filter(reason => !/eligible/i.test(reason)).slice(0,2).join(' · ') || 'Available listing information supports considering this home; required facts need verification.'}</span></p>
        {scored.length > 0 && criteria.importance && <details className="text-xs text-muted-foreground"><summary className="cursor-pointer">{gaps.length ? 'Incomplete preference evidence' : `${best.score}% estimated preference alignment`} · How it’s calculated</summary><p className="mt-1">Known must-haves carry weight 1; known high priorities carry weight 3. Nice-to-haves carry weight 1; unknown preferences are excluded. This is not an eligibility or availability guarantee.</p><p>{scored.map(item => `${item.label}: ${priorityEvidence(best.unit, criteria, item.key, state.costAssumptions, best.proximity)}`).join(' · ')}</p></details>}
        <details className="text-sm"><summary className="cursor-pointer font-medium">View matching units ({ms.length})</summary><ul className="mt-2 space-y-2">{ms.map(m => <li key={m.unit.id} className="flex flex-wrap items-center gap-2 border-t border-border pt-2 text-xs"><Link to="/unit/$unitId" params={{ unitId: m.unit.id }} search={{ fromAI: true, fromAISearch: dedicated }} className="font-medium underline">{m.unit.unit}</Link><span>{m.unit.floor === null ? 'Floor unlisted' : `Floor ${m.unit.floor}`} · {m.unit.beds === 0 ? 'Studio' : `${m.unit.beds} bedrooms`} · {m.unit.baths ?? 'Unknown'} bathrooms · {moneyOrNA(m.unit.cost.rent)} base rent/month</span></li>)}</ul></details>
        {best.unknowns.length > 0 && <details className="text-xs text-muted-foreground"><summary className="cursor-pointer">Additional verification details ({best.unknowns.length})</summary><ul className="mt-2 list-disc space-y-1 pl-4">{best.unknowns.map(x => <li key={x}>{x}</li>)}</ul></details>}
        <div className="flex flex-wrap items-center gap-2"><Link to="/apartments/$buildingId" params={{ buildingId: group.buildingId }} className="inline-flex min-h-9 items-center rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground">View building</Link><Button variant="outline" size="sm" aria-pressed={isBuildingSaved(group.buildingId)} onClick={() => toggleSavedBuilding(group.buildingId)}><Heart className="size-4"/>{isBuildingSaved(group.buildingId) ? 'Saved' : 'Save building'}</Button>{group.officialUrl && <a href={group.officialUrl} target="_blank" rel="noopener noreferrer" className="text-xs underline">Official property website</a>}</div>
      </div>
    </article>;
  })}</div>;
}