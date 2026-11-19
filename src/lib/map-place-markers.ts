import type { PlaceBranch } from './search-proximity';

export type MapPlace = PlaceBranch & { distanceMi?: number };

/** One consistent pin shape for every nearby place, so it never reads as an apartment price badge. */
export function placeMarkerSvg(fill: string, edge: string) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="30" height="40" viewBox="0 0 30 40"><path d="M15 1.8c-7.3 0-13.2 5.9-13.2 13.2 0 9.5 13.2 23.2 13.2 23.2s13.2-13.7 13.2-23.2c0-7.3-5.9-13.2-13.2-13.2z" fill="${fill}" stroke="${edge}" stroke-width="2"/><circle cx="15" cy="14.6" r="4.6" fill="${edge}"/></svg>`;
}

export function placeMarkerSize() {
  return { width: 30, height: 40, anchorX: 15, anchorY: 38 };
}

export function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character] ?? character);
}

export function placeDistanceLabel(distanceMi: number | undefined) {
  return typeof distanceMi === 'number' && Number.isFinite(distanceMi) ? `${distanceMi.toFixed(1)} miles away` : 'Distance unavailable';
}

/** Name and calculated distance appear only when the marker is clicked, so labels cannot overlap. */
export function destinationPopupHtml(branch: MapPlace) {
  return `<div style="font-family:Inter,Arial,sans-serif;max-width:230px;padding:2px 2px 0;color:var(--foreground,#26332E)"><p style="margin:0;font-size:13px;font-weight:600">${escapeHtml(branch.name)}</p><p style="margin:4px 0 0;font-size:12px;color:var(--primary,#466354)">${escapeHtml(placeDistanceLabel(branch.distanceMi))}</p><p style="margin:3px 0 0;font-size:11px;color:var(--muted-foreground,#6B7A72)">${escapeHtml(branch.address)}</p></div>`;
}
