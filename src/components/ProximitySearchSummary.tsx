import { MapPin, RotateCcw, X } from 'lucide-react';
import { useState } from 'react';
import type { ProximityRequest, ProximityResolution, PlaceBranch } from '@/lib/search-proximity';
import { proximityRuleLabel } from '@/lib/search-proximity';
import { Button, Select, Input } from './ui';

export function ProximitySearchSummary({ request, resolution, disabled, onChange, onClarify, onRetry, onChoose, onRemove }: {
  request: ProximityRequest;
  resolution: ProximityResolution | null;
  disabled: boolean;
  onChange: (request: ProximityRequest) => void;
  onClarify: (text: string) => void;
  onRetry: () => void;
  onChoose: (place: PlaceBranch) => void;
  onRemove: () => void;
}) {
  const status = resolution?.status;
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(request.destination);
  return <section aria-label={`Proximity to ${request.destination}`} className="space-y-3 border-b border-border py-3">
    <div className="flex items-center gap-2"><Button variant="secondary" size="sm" disabled={disabled} onClick={() => { setDraft(request.destination); setEditing(!editing); }} className="h-auto max-w-full whitespace-normal text-left">Near {request.destination}</Button><Button variant="ghost" size="sm" disabled={disabled} aria-label={`Remove ${request.destination}`} title={`Remove ${request.destination}`} onClick={onRemove}><X className="size-4"/></Button></div>
    {editing && <form className="flex gap-2" onSubmit={event => { event.preventDefault(); if (draft.trim()) { onClarify(draft.trim()); setEditing(false); } }}><Input aria-label={`Edit ${request.destination}`} value={draft} onChange={event => setDraft(event.target.value)}/><Button type="submit" disabled={!draft.trim() || disabled}>Apply</Button></form>}
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 items-start gap-2">
        <MapPin className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
        <div className="min-w-0">
          <h3 className="text-sm font-semibold">{status === 'ambiguous' ? `Which ${request.destination} do you mean?` : status === 'not_found' ? 'Destination not found' : status === 'failed' || !resolution ? 'Proximity needs verification' : 'Destination and distance rule'}</h3>
          <p className="mt-1 text-sm text-muted-foreground">{resolution?.message ?? proximityRuleLabel(request)}</p>
          {status === 'resolved' && <p className="mt-1 text-xs text-muted-foreground">{proximityRuleLabel(request)} · Google Places (New) · not travel time or walking distance</p>}
        </div>
      </div>
      <label className="flex shrink-0 items-center gap-2 text-xs font-medium">Distance rule
        <Select aria-label="Proximity radius" disabled={disabled} value={request.mode === 'closest' ? 'closest' : String(request.radiusMi)} onChange={event => {
          if (event.target.value === 'closest') onChange({ ...request, mode: 'closest' });
          else onChange({ ...request, mode: 'near', radiusMi: Number(event.target.value), maxMinutes: undefined, travelMode: undefined });
        }} className="min-h-11">
          <option value="closest">Closest · no radius</option>
          {[...new Set([0.25, 0.5, 1, 2, 5, request.radiusMi])].sort((a, b) => a - b).map(radius => <option key={radius} value={radius}>Within {radius} mile{radius === 1 ? '' : 's'}</option>)}
        </Select>
      </label>
    </div>
    {status === 'resolved' && resolution && resolution.branches.length > 1 && <label className="block text-xs font-medium">Branch
      <Select aria-label={`Choose branch for ${request.destination}`} value="any" disabled={disabled} onChange={event => { const place = resolution.branches.find(p => p.id === event.target.value); if (place) onChoose(place); }} className="mt-1 w-full"><option value="any">Any matching location · nearest to each apartment</option>{resolution.branches.map(place => <option key={place.id} value={place.id}>{place.name} — {place.address}</option>)}</Select>
    </label>}
    {status === 'ambiguous' && resolution && <div className="flex flex-wrap gap-2">{resolution.candidates.map(place => <Button key={place.id} variant="outline" size="sm" disabled={disabled} onClick={() => onChoose(place)} className="h-auto flex-col items-start whitespace-normal py-2 text-left">{place.name}<span className="block text-xs font-normal">{place.address}</span></Button>)}<Button variant="outline" size="sm" disabled={disabled} onClick={() => onChange({ ...request, kind: 'multiple' })}>Any matching location</Button></div>}
    {status === 'failed' && <Button variant="outline" size="sm" disabled={disabled} onClick={onRetry}><RotateCcw className="size-4" />Retry place lookup</Button>}
  </section>;
}
