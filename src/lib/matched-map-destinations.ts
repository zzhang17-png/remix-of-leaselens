import type { ProximityAssessment, PlaceBranch } from './search-proximity';
/** One nearest provider-verified destination per preference, only for the selected apartment. */
export function matchedMapDestinations(assessment: ProximityAssessment | null): PlaceBranch[] {
  return (assessment?.assessments ?? (assessment ? [assessment] : [])).flatMap(a => 'branch' in a && 'distanceMi' in a && Number.isFinite(a.distanceMi) ? [a.branch] : []).filter((b, i, all) => all.findIndex(other => other.id === b.id) === i);
}
