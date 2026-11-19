import { z } from "zod";
import { computeCost, defaultAssumptions, money } from "./cost";
import { computeSun, scenarioFromUnit } from "./sun";
import type { CostAssumptions, SunScenario, Unit } from "./types";
import { matchesLocation } from './locations';
import { amenityEvidence } from './search-amenities';
import { proximitySchema, proximityLimitation, assessProximity, type ProximityAssessment, type ProximityResolution } from './search-proximity';
import { assessDestinations, compareProximity, destinationRequests } from './multi-proximity';
import { requiredCriteria } from './search-priorities';
import { petPermission, parkingPermission } from './discover-policies';

export const criteriaSchema = z.object({
  importance: z.record(z.string(), z.enum(['must', 'high', 'flexible'])).optional(),
  location: z.string().max(200).default(""),
  proximity: proximitySchema.nullable().default(null),
  budget: z.number().nonnegative().nullable().default(null),
  budgetBasis: z.enum(["rent", "total"]).default("total"),
  beds: z.number().int().min(0).max(10).nullable().default(null),
  baths: z.number().min(0).max(10).nullable().default(null),
  minSize: z.number().nonnegative().default(0),
  moveIn: z.string().max(20).default(""),
  pet: z.enum(["any", "cats", "dogs", "both", "none", "pet-friendly"]).default("any"),
  confirmedPetsOnly: z.boolean().default(false),
  parking: z.boolean().default(false),
  parkingChoice: z.string().optional(),
  bedsMin: z.number().optional(),
  amenities: z.array(z.string().max(100)).max(20).default([]),
  sunlight: z.enum(["any", "morning", "afternoon", "bright"]).default("any"),
  priorities: z
    .array(z.enum(["cost", "light", "quiet", "space", "commute", "walkability"]))
    .max(6)
    .default([]),
  commuteMax: z.number().nonnegative().nullable().default(null),
  lifestyle: z.array(z.string().max(200)).max(10).default([]),
  sort: z.enum(["relevance", "cost", "size"]).default("relevance"),
});
export type SearchCriteria = z.infer<typeof criteriaSchema>;
export const emptyCriteria = criteriaSchema.parse({});

export interface Match {
  unit: Unit;
  score: number;
  reasons: string[];
  tradeoffs: string[];
  unknowns: string[];
  cost: ReturnType<typeof computeCost>;
  /** null = sunlight not measured for this listing */
  light: { morning: number; afternoon: number; daytime: number } | null;
  proximity: ProximityAssessment | null;
}
export interface SearchOutcome {
  matches: Match[];
  excluded: { id: string; building: string; reasons: string[] }[];
}

export function lightOf(unit: Unit, scenario: SunScenario | null | undefined = scenarioFromUnit(unit)) {
  if (!scenario) return null;
  const intensity = (time: number) =>
    computeSun({ ...scenario, time }, scenario.orientation).intensity;
  return {
    morning: intensity(9),
    afternoon: intensity(16),
    daytime: (intensity(9) + intensity(12) + intensity(16)) / 3,
  };
}

export function searchApartments(
  source: Unit[],
  criteria: SearchCriteria,
  assumptions: Record<string, CostAssumptions> = {},
  scenarios: Record<string, SunScenario> = {},
  proximityResolution: ProximityResolution | null = null,
): SearchOutcome {
  const requestedProximity = criteria.proximity;
  const importance = criteria.importance;
  criteria = requiredCriteria(criteria);
  const matches: Match[] = [];
  const excluded: SearchOutcome["excluded"] = [];
  const cheapest = Math.min(
    ...source.map(
      (u) =>
        computeCost(u.cost, {
          ...(assumptions[u.id] ?? defaultAssumptions),
          parkingOn: criteria.parking || Boolean(assumptions[u.id]?.parkingOn),
          petOn: criteria.pet !== "any" && criteria.pet !== "none" || Boolean(assumptions[u.id]?.petOn),
        }).leaseAverage,
    ),
  );
  for (const unit of source) {
    const a = assumptions[unit.id] ?? defaultAssumptions;
    const cost = computeCost(unit.cost, {
      ...a,
      parkingOn: criteria.parking || a.parkingOn,
      petOn: criteria.pet !== "any" && criteria.pet !== "none" || a.petOn,
    });
    const price = criteria.budgetBasis === "rent" ? cost.rent : cost.monthlyTotal;
    const violations: string[] = [];
    const unknowns = [...cost.unknowns.map((s) => `${s} unknown; total may increase`)];
    const reasons: string[] = [];
    const tradeoffs: string[] = [];
    if (!matchesLocation(unit, criteria.location))
      violations.push("Outside requested location");
    if (criteria.budget !== null && price > criteria.budget)
      violations.push(
        `${money(price)} ${criteria.budgetBasis === "rent" ? "base rent" : "known monthly total"} exceeds ${money(criteria.budget)} budget`,
      );
    if (criteria.beds !== null && (criteria.bedsMin ? unit.beds < criteria.bedsMin : unit.beds !== criteria.beds))
      violations.push("Bedroom count does not match");
    // Unknown (null) facts are never violations and never zero: they become unknowns to verify.
    if (criteria.baths !== null) {
      if (unit.baths === null) unknowns.push("Bathroom count not listed");
      else if (unit.baths < criteria.baths) violations.push("Not enough bathrooms");
    }
    if (unit.sqft === null) {
      if (criteria.minSize > 0) unknowns.push("Floor area not listed; minimum size not confirmed");
    } else if (unit.sqft < criteria.minSize) violations.push("Below minimum floor area");
    if (criteria.commuteMax !== null) {
      if (unit.commuteMin === null) unknowns.push("Commute time not verified (no routing data)");
      else if (unit.commuteMin > criteria.commuteMax)
        violations.push("Estimated demo-workplace commute exceeds limit");
    }
    if (criteria.pet !== "any") {
      const permission = petPermission(unit, criteria.pet);
      if (permission === 'unknown') {
        unknowns.push("Pet policy needs confirmation.");
        if (criteria.confirmedPetsOnly) violations.push("Pet eligibility not confirmed");
      } else if (permission === 'unmet') violations.push(criteria.pet === 'dogs' ? 'Dogs not permitted' : criteria.pet === 'cats' ? 'Cats not permitted' : 'Pets not permitted');
      else reasons.push(`Pet policy: ${unit.petPolicy}`);
    }
    if (criteria.parkingChoice && criteria.parkingChoice !== 'any') {
      const evidence = parkingPermission(unit, criteria.parkingChoice);
      if (evidence === 'unmet') violations.push('Parking requirement not met');
      else if (evidence === 'unknown') unknowns.push('Parking requirement unverified');
    }
    if (criteria.parking) {
      if (/no parking|not available/.test(unit.parkingPolicy.toLowerCase()))
        violations.push("No parking available");
      else if (!unit.parkingPolicy.trim() || /waitlist|first-come|unknown|not listed/.test(unit.parkingPolicy.toLowerCase()))
        unknowns.push(`Parking is not guaranteed: ${unit.parkingPolicy}`);
      else reasons.push(unit.parkingPolicy);
    }
    for (const amenity of criteria.amenities) {
      const evidence = amenityEvidence(unit, amenity);
      if (evidence.status === 'unmet') violations.push(evidence.label);
      else if (evidence.status === 'unknown') unknowns.push(evidence.label);
      else reasons.push(evidence.label);
    }
    let proximity: ProximityAssessment | null = null;
    if (requestedProximity) {
      proximity = assessDestinations(unit, requestedProximity, proximityResolution);
      for (const [index, assessment] of (proximity.assessments ?? [proximity]).entries()) {
        const key = index === 0 ? 'proximity' : `destination:${assessment.destination}`;
        if (assessment.status === 'unmet' && (importance?.[key] ?? 'flexible') === 'must') violations.push(`Outside the ${assessment.radiusMi}-mile straight-line radius of ${assessment.destination}`);
        else if (assessment.status === 'unmet') tradeoffs.push(assessment.label);
        else if (assessment.status === 'unknown') unknowns.push(assessment.label);
        else reasons.push(assessment.label);
      }
    }
    // Yearless demo availability is not a confirmed current date.
    if (criteria.moveIn) {
      const fullDate = unit.availability.match(/\d{4}-\d{2}-\d{2}/)?.[0];
      if (fullDate && fullDate > criteria.moveIn)
        violations.push("Available after requested move-in");
      else if (!fullDate)
        unknowns.push(`Move-in timing unverified: ${unit.availability} (year not specified)`);
    }
    if (violations.length) {
      excluded.push({ id: unit.id, building: unit.building, reasons: violations });
      continue;
    }
    if (criteria.budget !== null)
      reasons.push(
        unit.cost.rent === null ? 'Base rent unlisted; budget eligibility needs confirmation' : criteria.budgetBasis === 'total' && cost.incomplete ? `Known monthly subtotal under ${money(criteria.budget)}; total-budget eligibility needs confirmation` : `Within ${money(criteria.budget)} ${criteria.budgetBasis === "rent" ? "base-rent" : "estimated monthly total"} ceiling on known costs`,
      );
    if (criteria.beds !== null) reasons.push(`${unit.beds}-bedroom layout`);
    const light = lightOf(unit, scenarios[unit.id]);
    const factors: number[] = [];
    const priorities = new Set(criteria.priorities);
    if (criteria.sunlight !== "any") priorities.add("light");
    for (const priority of priorities) {
      if (priority === "cost") {
        factors.push(Math.min(1, cheapest / cost.leaseAverage));
        reasons.push(`${money(cost.leaseAverage, true)} lease-average monthly estimate`);
      }
      if (priority === "light") {
        if (light === null) {
          unknowns.push("Sunlight not measured for this listing; light preference not scored");
          continue;
        }
        const level =
          criteria.sunlight === "morning"
            ? light.morning
            : criteria.sunlight === "afternoon"
              ? light.afternoon
              : light.daytime;
        factors.push(level);
        if (level > 0.35)
          reasons.push(
            `${criteria.sunlight === "any" ? "Daytime" : criteria.sunlight} light aligns with your preference (simulation)`,
          );
        else
          tradeoffs.push(
            `Limited ${criteria.sunlight === "any" ? "daytime" : criteria.sunlight} direct light in the simulation`,
          );
      }
      if (priority === "quiet") {
        factors.push(unit.noiseNote ? 0.2 : 0.5);
        unknowns.push("Quietness is not measured; no report does not prove quiet");
      }
      if (priority === "space") {
        if (unit.sqft === null) unknowns.push("Floor area not listed; space preference not scored");
        else {
          const largest = Math.max(...source.flatMap((u) => (u.sqft === null ? [] : [u.sqft])));
          factors.push(unit.sqft / largest);
          reasons.push(`${unit.sqft} sq ft`);
        }
      }
      if (priority === "commute") {
        if (unit.commuteMin === null) unknowns.push("Commute not verified; commute preference not scored");
        else {
          factors.push(Math.max(0, 1 - unit.commuteMin / 60));
          reasons.push(`${unit.commuteMin}-minute estimated commute to demo workplace`);
        }
      }
      if (priority === "walkability") {
        const distance = Math.min(
          ...unit.pois.filter((p) => p.kind === "transit").map((p) => p.distanceMi),
        );
        factors.push(Math.max(0, 1 - distance));
        reasons.push(`Transit about ${distance} mi away (estimated)`);
      }
    }
    if (unit.noiseNote) tradeoffs.push(unit.noiseNote);
    if (unit.offer) tradeoffs.push("Rent credits are temporary; payments increase when they end");
    if (unit.obstructed) tradeoffs.push("Main windows face a nearby building");
    if (criteria.lifestyle.length)
      unknowns.push(`Lifestyle preferences require confirmation: ${criteria.lifestyle.join(", ")}`);
    if (unit.management === null || unit.management.source === "Not yet verified")
      unknowns.push("Management details not verified");
    unknowns.push(
      unit.dataSource === "official"
        ? "Availability is from the official listing snapshot, not a live vacancy check"
        : "Availability is demo information, not a live vacancy check",
    );
    // Score = 60% eligible hard-fit baseline + 40% average requested soft alignment,
    // minus 5 points per unresolved non-availability question, capped at 20.
    const alignment = factors.length ? factors.reduce((a, b) => a + b, 0) / factors.length : 1;
    const penalty = Math.min(20, (unknowns.length - 1) * 5);
    const score = Math.round(Math.max(0, 60 + 40 * alignment - penalty));
    matches.push({
      unit,
      cost,
      light,
      score,
      reasons: reasons.length ? reasons : ["Candidate on available listing information; verify required facts"],
      tradeoffs,
      unknowns,
      proximity,
    });
  }
  matches.sort((a, b) =>
    requestedProximity && criteria.sort === 'relevance'
      ? compareProximity(a.proximity, b.proximity) || a.cost.monthlyTotal - b.cost.monthlyTotal
      : criteria.sort === "cost"
      ? a.cost.leaseAverage - b.cost.leaseAverage
      : criteria.sort === "size"
        ? (b.unit.sqft ?? -1) - (a.unit.sqft ?? -1)
        : b.score - a.score || a.cost.monthlyTotal - b.cost.monthlyTotal,
  );
  return { matches, excluded };
}

export function preferenceLabels(c: SearchCriteria) {
  return [
    c.location,
    ...destinationRequests(c.proximity).map(r => r.mode === 'closest' ? `Closest to ${r.destination} · straight-line` : `Near ${r.destination} · ${r.radiusMi} mi straight-line`),
    c.budget === null
      ? ""
      : `${money(c.budget)} ${c.budgetBasis === "rent" ? "base rent" : "all-in"}`,
    c.beds === null ? "" : `${c.beds} bedroom`,
    c.baths === null ? "" : `${c.baths}+ bath`,
    c.pet === "any" ? "" : c.pet,
    c.parking ? "Parking" : "",
    c.moveIn ? `By ${c.moveIn}` : "",
    c.minSize ? `${c.minSize}+ sq ft` : "",
    c.sunlight === "any" ? "" : `${c.sunlight} light`,
    ...c.amenities,
    ...c.priorities,
    ...c.lifestyle,
  ].filter(Boolean);
}
