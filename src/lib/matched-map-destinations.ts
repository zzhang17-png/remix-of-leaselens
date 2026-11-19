import type { ProximityAssessment, PlaceBranch } from './search-proximity';

/** A provider-verified branch plus the straight-line distance already computed for the selected apartment. */
export type MapDestination = PlaceBranch & { distanceMi: number };

/** One nearest provider-verified destination per preference, only for the selected apartment. */
export function matchedMapDestinations(assessment: ProximityAssessment | null): MapDestination[] {
  return (assessment?.assessments ?? (assessment ? [assessment] : []))
    .flatMap(a => 'branch' in a && 'distanceMi' in a && Number.isFinite(a.distanceMi) ? [{ ...a.branch, distanceMi: a.distanceMi }] : [])
    .filter((b, i, all) => all.findIndex(other => other.id === b.id) === i);
}
