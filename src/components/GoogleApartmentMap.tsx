/// <reference types="google.maps" />
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { MarkerClusterer } from '@googlemaps/markerclusterer';
import { Heart, LocateFixed, X } from 'lucide-react';
import type { BuildingGroup } from '@/lib/real-data/grouping';
import { buildingUnitCountLabel } from '@/lib/real-data/grouping';
import { partitionMapListings, unitCount, type MappedBuilding } from '@/lib/map-listings';
import { moneyOrNA } from '@/lib/cost';
import { useStore } from '@/lib/store';
import { SafeImage } from '@/components/SafeImage';
import { destinationPopupHtml, placeMarkerSize, placeMarkerSvg, type MapPlace } from '@/lib/map-place-markers';
import { Button, Pill } from '@/components/ui';

let mapsPromise: Promise<void> | null = null;

function loadGoogleMaps() {
  const key = import.meta.env['VITE_LOVABLE_CONNECTOR_GOOGLE_MAPS_BROWSER_KEY'];
  const channel = import.meta.env['VITE_LOVABLE_CONNECTOR_GOOGLE_MAPS_TRACKING_ID'];
  if (!key || !channel) return Promise.reject(new Error('Google Maps browser credentials are not configured.'));
  if (typeof google !== 'undefined' && google.maps?.Map) return Promise.resolve();
  if (mapsPromise) return mapsPromise;

  mapsPromise = new Promise<void>((resolve, reject) => {
    const callbackName = 'initLeaseLensGoogleMap';
    const target = window as unknown as Record<string, unknown>;
    const cleanCallback = () => { delete target[callbackName]; };
    target[callbackName] = () => {
      cleanCallback();
      if (typeof google !== 'undefined' && google.maps?.Map) resolve();
      else {
        mapsPromise = null;
        reject(new Error('Google Maps loaded without its map library.'));
      }
    };
    target['gm_authFailure'] = () => {
      cleanCallback();
      mapsPromise = null;
      reject(new Error('Google Maps rejected the browser key or its authorized origin.'));
    };
    const script = document.createElement('script');
    script.async = true;
    script.dataset['leaseLensGoogleMaps'] = 'true';
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&loading=async&callback=${callbackName}&channel=${encodeURIComponent(channel)}&language=en&region=US`;
    script.onerror = () => {
      cleanCallback();
      mapsPromise = null;
      reject(new Error('The Google Maps script could not be downloaded.'));
    };
    document.head.appendChild(script);
  });
  return mapsPromise;
}

function cssColor(token: string) {
  return getComputedStyle(document.documentElement).getPropertyValue(token).trim();
}

function markerIcon(text: string, selected = false, cluster = false): google.maps.Icon {
  const width = cluster ? 52 : Math.max(76, Math.min(132, text.length * 9 + 30));
  const emphasized = selected || cluster;
  const background = emphasized ? cssColor('--primary') : cssColor('--card');
  const foreground = emphasized ? cssColor('--primary-foreground') : cssColor('--foreground');
  const border = emphasized ? cssColor('--primary') : cssColor('--border');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="44" viewBox="0 0 ${width} 44"><rect x="1.5" y="1.5" width="${width - 3}" height="41" rx="20.5" fill="${background}" stroke="${border}" stroke-width="2"/><text x="${width / 2}" y="27" text-anchor="middle" fill="${foreground}" font-family="Inter,Arial,sans-serif" font-size="14" font-weight="600">${text}</text></svg>`;
  return {
    url: `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`,
    scaledSize: new google.maps.Size(width, 44),
    anchor: new google.maps.Point(width / 2, 22),
  };
}

/** Every nearby place shares this one pin so it never reads as an apartment price badge. */
function placeMarkerIcon(): google.maps.Icon {
  const svg = placeMarkerSvg(cssColor('--sun') || '#E8C36B', cssColor('--sun-foreground') || '#5C4526');
  const size = placeMarkerSize();
  return {
    url: `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`,
    scaledSize: new google.maps.Size(size.width, size.height),
    anchor: new google.maps.Point(size.anchorX, size.anchorY),
  };
}

function fitMapToListings(map: google.maps.Map, listings: MappedBuilding[]) {  if (!listings.length) return;
  if (listings.length === 1) {
    const first = listings[0];
    if (!first) return;
    map.setCenter(first.position);
    map.setZoom(15);
    return;
  }
  const bounds = new google.maps.LatLngBounds();
  listings.forEach(listing => bounds.extend(listing.position));
  map.fitBounds(bounds, { top: 64, right: 64, bottom: 64, left: 64 });
  google.maps.event.addListenerOnce(map, 'idle', () => {
    if ((map.getZoom() ?? 0) > 16) map.setZoom(16);
  });
}

export function GoogleApartmentMap({
  groups,
  selectedId,
  onSelect,
  buildingMode = true,
  destinations = [],
}: {
  groups: BuildingGroup[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  buildingMode?: boolean;
  destinations?: MapPlace[];
}) {
  const container = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<google.maps.Map | null>(null);
  const [error, setError] = useState('');
  const [dismissed, setDismissed] = useState(false);
  const { isBuildingSaved, toggleSavedBuilding, isSaved, toggleSave } = useStore();
  const { mapped, unmapped } = useMemo(() => partitionMapListings(groups), [groups]);
  const resultSignature = mapped.map(({ group, position }) => `${group.buildingId}:${position.lat},${position.lng}`).join('|');
  const selected = groups.find(group => group.units.some(unit => unit.id === selectedId));
  const totalUnits = unitCount(groups);
  const unmappedUnits = unitCount(unmapped);

  useEffect(() => {
    let cancelled = false;
    setError('');
    void loadGoogleMaps().then(() => {
      if (cancelled || !container.current) return;
      const initialPosition = mapped[0]?.position ?? { lat: 34.0407, lng: -118.2468 };
      const instance = new google.maps.Map(container.current, {
        center: initialPosition,
        zoom: 12,
        clickableIcons: false,
        draggable: true,
        scrollwheel: true,
        gestureHandling: 'greedy',
        keyboardShortcuts: true,
        zoomControl: true,
        mapTypeControl: false,
        streetViewControl: false,
        fullscreenControl: false,
        internalUsageAttributionIds: ['gmp_git_agentskills_v1'],
      });
      setMap(instance);
    }).catch((reason: unknown) => {
      if (!cancelled) setError(reason instanceof Error ? reason.message : 'Google Maps could not load.');
    });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (map) fitMapToListings(map, mapped);
    // Fit only when the filtered result set changes, never while exploring or selecting.
  }, [map, resultSignature]);

  useEffect(() => {
    if (!map) return;
    const markers = mapped.map(({ group, position }) => {
      const price = moneyOrNA(group.fromRent);
      const marker = new google.maps.Marker({
        position,
        title: `${group.building}, ${price} base rent`,
        icon: markerIcon(price, group.representative.id === selectedId),
        zIndex: group.representative.id === selectedId ? 900 : 1,
      });
      marker.addListener('click', () => {
        setDismissed(false);
        onSelect(group.representative.id);
      });
      return marker;
    });
    const clusterer = new MarkerClusterer({
      map,
      markers,
      renderer: {
        render: ({ count, position }) => new google.maps.Marker({
          position,
          title: `${count} buildings. Activate to zoom in.`,
          icon: markerIcon(String(count), false, true),
          zIndex: 1000 + count,
        }),
      },
    });
    return () => {
      clusterer.clearMarkers();
      (clusterer as unknown as google.maps.OverlayView).setMap(null);
      markers.forEach(marker => google.maps.event.clearInstanceListeners(marker));
    };
  }, [map, resultSignature, selectedId]);

  const destinationSignature = destinations.map(b => `${b.id}:${b.latitude},${b.longitude}:${Number.isFinite(b.distanceMi) ? b.distanceMi : ''}`).join('|');
  useEffect(() => {
    if (!map || !selected || dismissed) return;
    const popup = new google.maps.InfoWindow({ ariaLabel: 'Nearby place details', maxWidth: 260 });
    const markers = destinations.map(branch => {
      const marker = new google.maps.Marker({
        map,
        position: { lat: branch.latitude, lng: branch.longitude },
        title: `${branch.name} · ${branch.address}`,
        icon: placeMarkerIcon(),
        zIndex: 1100,
      });
      marker.addListener('click', () => {
        popup.setContent(destinationPopupHtml(branch));
        popup.open({ anchor: marker, map, shouldFocus: false });
      });
      return marker;
    });
    return () => {
      popup.close();
      markers.forEach(marker => {
        google.maps.event.clearInstanceListeners(marker);
        marker.setMap(null);
      });
    };
  }, [map, selectedId, destinationSignature, dismissed]);

  useEffect(() => setDismissed(false), [selectedId]);

  return (
    <section className="overflow-hidden rounded-lg border border-border" aria-label="Apartment map">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-card px-3 py-2">
        <div>
          <p className="text-xs text-muted-foreground">{buildingMode ? 'Official-page building coordinates' : 'Demo locations — approximate'}</p>
          <p className="text-sm font-medium" role="status">{buildingMode ? buildingUnitCountLabel(groups.length, totalUnits) : `${totalUnits} ${totalUnits === 1 ? 'unit' : 'units'}`}</p>
        </div>
        <div className="flex items-center gap-2">
          <Pill tone="sage">{mapped.length} mapped</Pill>
          <Button variant="outline" size="sm" className="h-11" disabled={!mapped.length || !map} onClick={() => map && fitMapToListings(map, mapped)}>
            <LocateFixed className="size-4" />Show all results
          </Button>
        </div>
      </div>
      {unmapped.length ? (
        <details className="border-b border-border bg-concern/10 px-3 py-2 text-xs text-concern">
          <summary className="cursor-pointer font-medium">{buildingUnitCountLabel(unmapped.length, unmappedUnits)} cannot be mapped</summary>
          <p className="mt-1">Verified coordinates are unavailable. No marker positions have been guessed: {unmapped.map(group => group.building).join(', ')}.</p>
        </details>
      ) : null}
      <div className="relative h-[470px] bg-secondary/40">
        <div ref={container} className="h-full w-full" aria-label="Interactive Google map of matching apartments" />
        {!map && !error ? <div role="status" className="absolute inset-0 grid place-items-center bg-card/80 text-sm text-muted-foreground">Loading Google Maps…</div> : null}
        {error ? <div role="alert" className="absolute inset-0 grid place-items-center bg-card p-6 text-center"><div><p className="font-semibold text-concern">Google Maps could not load</p><p className="mt-2 text-sm text-muted-foreground">{error}</p><p className="mt-2 text-xs text-muted-foreground">The schematic demo map has not been substituted.</p></div></div> : null}
        {selected && !dismissed ? (
          <div role="dialog" aria-label={`${selected.building} map preview`} className="absolute inset-x-2 bottom-10 max-h-72 overflow-y-auto rounded-lg border border-border bg-card shadow-float sm:max-w-md">
            <div className="relative">
              <SafeImage src={selected.photo} alt={selected.building} className="h-28 w-full object-cover" />
              <Button variant="outline" className="absolute right-2 top-2 size-9 p-0" aria-label="Dismiss property preview" onClick={() => setDismissed(true)}><X className="size-4" /></Button>
            </div>
            <div className="space-y-2 p-3">
              <h3 className="text-base font-semibold">{selected.building}</h3>
              <p className="text-xs text-muted-foreground">{selected.neighborhood}{selected.address ? ` · ${selected.address}` : ''}</p>
              <p className="text-sm"><strong>{moneyOrNA(selected.fromRent)}</strong> lowest matching base rent / mo</p>
              <p className="text-xs text-muted-foreground">{selected.units.length} matching {selected.units.length === 1 ? 'unit' : 'units'}</p>
              <div className="flex items-center gap-2">
                {buildingMode ? (
                  <Button variant={isBuildingSaved(selected.buildingId) ? 'secondary' : 'outline'} aria-label={isBuildingSaved(selected.buildingId) ? 'Unsave map building' : 'Save map building'} onClick={() => toggleSavedBuilding(selected.buildingId)}><Heart className="size-4" />{isBuildingSaved(selected.buildingId) ? 'Saved' : 'Save'}</Button>
                ) : (
                  <Button variant={isSaved(selected.representative.id) ? 'secondary' : 'outline'} aria-label={isSaved(selected.representative.id) ? 'Unsave map apartment' : 'Save map apartment'} onClick={() => toggleSave(selected.representative.id)}><Heart className="size-4" />{isSaved(selected.representative.id) ? 'Saved' : 'Save'}</Button>
                )}
                {buildingMode ? <Link to="/apartments/$buildingId" params={{ buildingId: selected.buildingId }} className="flex min-h-11 flex-1 items-center justify-center rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground">View building</Link> : <Link to="/unit/$unitId" params={{ unitId: selected.representative.id }} search={{ fromMap: true }} className="flex min-h-11 flex-1 items-center justify-center rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground">View Details</Link>}
              </div>
            </div>
          </div>
        ) : null}
      </div>
      <p className="border-t border-border bg-card px-3 py-2 text-[11px] text-muted-foreground">Google Maps content is subject to <a href="https://maps.google.com/help/terms_maps/?utm_campaign=gmp_lovable_agentskills_v1" target="_blank" rel="noopener noreferrer" className="underline">Google Maps terms</a> and the <a href="https://policies.google.com/privacy?utm_campaign=gmp_lovable_agentskills_v1" target="_blank" rel="noopener noreferrer" className="underline">Google Privacy Policy</a>.</p>
    </section>
  );
}
