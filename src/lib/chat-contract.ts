import { z } from "zod";
import { criteriaSchema } from "./apartment-search";

export const historySchema = z
  .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(40000) }))
  .max(200);
export const chatRequestSchema = z.object({
  messages: historySchema,
  criteria: criteriaSchema,
  comparisonIds: z.array(z.string()).max(3),
  visibleIds: z.array(z.string()).max(100),
  assumptions: z.record(
    z.object({
      parkingOn: z.boolean(),
      petOn: z.boolean(),
      overrides: z.record(z.number().nonnegative()),
      leaseMonths: z.number().int().min(1).max(60).optional(),
    }),
  ),
  scenarios: z.record(
    z.object({
      time: z.number(),
      season: z.enum(["winter", "spring", "summer", "fall"]),
      orientation: z.enum(["north", "east", "south", "west"]),
      floor: z.number(),
      obstructed: z.boolean(),
      windowsOpenIds: z.array(z.string()),
      custom: z.boolean(),
    }),
  ),
});
export const extractionSchema = z.object({
  criteria: criteriaSchema,
  action: z.enum(["search", "compare", "save", "explain"]),
  targetIds: z.array(z.string()).max(3),
});
export const chatEventSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("result"),
    criteria: criteriaSchema,
    action: z.enum(["search", "compare", "save", "explain"]),
    targetIds: z.array(z.string()),
    matchedIds: z.array(z.string()),
    excluded: z.array(
      z.object({ id: z.string(), building: z.string(), reasons: z.array(z.string()) }),
    ),
  }),
  z.object({ type: z.literal("delta"), text: z.string() }),
  z.object({ type: z.literal("done") }),
  z.object({ type: z.literal("error"), message: z.string() }),
]);
export type ChatEvent = z.infer<typeof chatEventSchema>;
