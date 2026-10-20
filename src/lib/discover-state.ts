import { z } from "zod";

export const discoverStateSchema = z.object({
  q: z.string().default(""),
  maxPrice: z.number().default(4000),
  priceBasis: z.enum(["rent", "total"]).default("total"),
  beds: z.string().default("any"),
  baths: z.string().default("any"),
  minSize: z.number().default(0),
  pets: z.string().default("any"),
  parking: z.string().default("any"),
  amenity: z.string().default("any"),
  moveIn: z.string().default(""),
  sort: z.enum(["cost", "size", "relevance"]).default("relevance"),
  selected: z.string().nullable().default(null),
  view: z.enum(["list", "map"]).default("list"),
  mapZoom: z.number().min(1).max(3).default(1),
});
export type DiscoverState = z.infer<typeof discoverStateSchema>;
export const defaultDiscoverState = discoverStateSchema.parse({});
