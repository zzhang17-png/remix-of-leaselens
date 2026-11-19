import { MapPin, RotateCcw } from 'lucide-react';
import type { ProximityRequest, ProximityResolution } from '@/lib/search-proximity';
import { proximityRuleLabel } from '@/lib/search-proximity';
import { Button, Select } from './ui';

export function ProximitySearchSummary({ request, resolution, disabled, onChange, onClarify, onRetry }: {
  request: ProximityRequest;
  resolution: ProximityResolution | null;
  disabled: boolean;
  onChange: (request: ProximityRequest) => void;
  onClarify: (text: string) => void;
  onRetry: () => void;
}) {
  const status = resolution?.status;
  return <section aria-label="Proximity search" className="space-y-3 rounded-lg border border-border bg-secondary/35 p-3">
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 items-start gap-2">
        <MapPin className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
        <div className="min-w-0">
          <h3 className="text-sm font-semibold">{status === 'ambiguous' ? 'Choose the exact destination' : status === 'not_found' ? 'Destination not found' : status === 'failed' || !resolution ? 'Proximity needs verification' : 'Destination and distance rule'}</h3>
          <p className="mt-1 text-sm text-muted-foreground">{resolution?.message ?? proximityRuleLabel(request)}</p>
          {status === 'resolved' && <p className="mt-1 text-xs text-muted-foreground">{proximityRuleLabel(request)} · Google Places (New) · not travel time or walking distance</p>}
        </div>
      </div>
      <label className="flex shrink-0 items-center gap-2 text-xs font-medium">Distance rule
        <Select aria-label="Proximity radius" disabled={disabled} value={request.mode === 'closest' ? 'closest' : String(request.radiusMi)} onChange={event => {
          if (event.target.value === 'closest') onChange({ ...request, mode: 'closest' });
          else onChange({ ...request, mode: 'near', radiusMi: Number(event.target.value) });
        }} className="min-h-11">
          <option value="closest">Closest · no radius</option>
          {[...new Set([0.25, 0.5, 1, 2, 5, request.radiusMi])].sort((a, b) => a - b).map(radius => <option key={radius} value={radius}>Within {radius} mi</option>)}
        </Select>
      </label>
    </div>
    {status === 'ambiguous' && resolution && <div className="flex flex-wrap gap-2">{resolution.candidates.map(place => <Button key={place.id} variant="outline" size="sm" disabled={disabled} onClick={() => onClarify(`near ${place.name} at ${place.address}`)} className="h-auto whitespace-normal py-2 text-left">{place.name}<span className="block text-xs font-normal">{place.address}</span></Button>)}</div>}
    {status === 'failed' && <Button variant="outline" size="sm" disabled={disabled} onClick={onRetry}><RotateCcw className="size-4" />Retry place lookup</Button>}
  </section>;
}
