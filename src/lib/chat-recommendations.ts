import { z } from "zod";
import { criteriaSchema, searchApartments } from "./apartment-search";
import type { CostAssumptions, SunScenario, Unit } from "./types";
import { chatRequestSchema } from "./chat-contract";
import { conversationSchema, conversationalRecommendations } from "./conversation-engine";
import { proximityResolutionSchema } from './search-proximity';

const recommendationSchema = z.object({
  matchedIds: z.array(z.string()),
  personalization: conversationSchema.optional(),
  criteria: criteriaSchema,
  assumptions: chatRequestSchema.shape.assumptions.optional(),
  scenarios: chatRequestSchema.shape.scenarios.optional(),
  proximityResolution: proximityResolutionSchema.nullable().optional(),
});

export function chatRecommendations(
  output: unknown,
  source: Unit[],
  assumptions: Record<string, CostAssumptions> = {},
  scenarios: Record<string, SunScenario> = {},
) {
  const parsed = recommendationSchema.safeParse(output);
  if (!parsed.success) return [];
  const proximityResolution = parsed.data.proximityResolution ?? null;
  const matches = (parsed.data.personalization
    ? { matches: conversationalRecommendations(source, parsed.data.criteria, parsed.data.personalization, parsed.data.assumptions ?? assumptions, parsed.data.scenarios ?? scenarios, proximityResolution) }
    : { matches: searchApartments(source, parsed.data.criteria, parsed.data.assumptions ?? assumptions, parsed.data.scenarios ?? scenarios, proximityResolution).matches.map(m => ({ ...m, alternativeReasons: [] as string[] })) }).matches;
  return parsed.data.matchedIds
    .flatMap((id) => {
      const match = matches.find((m) => m.unit.id === id);
      return match ? [match] : [];
    })
    .filter((m, index, all) => all.findIndex((other) => other.unit.id === m.unit.id) === index)
    .slice(0, 3);
}
