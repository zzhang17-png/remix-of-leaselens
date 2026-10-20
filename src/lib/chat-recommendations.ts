import { z } from "zod";
import { criteriaSchema, searchApartments } from "./apartment-search";
import type { CostAssumptions, SunScenario, Unit } from "./types";

const recommendationSchema = z.object({
  matchedIds: z.array(z.string()),
  criteria: criteriaSchema,
});

export function chatRecommendations(
  output: unknown,
  source: Unit[],
  assumptions: Record<string, CostAssumptions> = {},
  scenarios: Record<string, SunScenario> = {},
) {
  const parsed = recommendationSchema.safeParse(output);
  if (!parsed.success) return [];
  const matches = searchApartments(source, parsed.data.criteria, assumptions, scenarios).matches;
  return parsed.data.matchedIds
    .flatMap((id) => {
      const match = matches.find((m) => m.unit.id === id);
      return match ? [match] : [];
    })
    .filter((m, index, all) => all.findIndex((other) => other.unit.id === m.unit.id) === index)
    .slice(0, 3);
}
