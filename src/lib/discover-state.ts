import { z } from "zod";
import { REAL_DATA_ENABLED } from "./real-data/flags";
import { DTLA_LOCATION } from './locations';

/** Mock mode keeps its $4,000 ceiling. Real-data mode defaults to no maximum (null). */
export const DEFAULT_MAX_PRICE: number | null = REAL_DATA_ENABLED ? null : 4000;

export const discoverStateSchema = z.object({
  location: z.string().default(DTLA_LOCATION),
  q: z.string().default("").transform(() => ""),
  maxPrice: z.number().nullable().default(DEFAULT_MAX_PRICE),
  priceBasis: z.enum(["rent", "total"]).default("total"),
  beds: z.string().default("any"),
  baths: z.string().default("any"),
  minSize: z.number().default(0),
  pets: z.string().default("any"),
  parking: z.string().default("any"),
  amenities: z.array(z.string()).default([]),
  moveIn: z.string().default(""),
  sort: z.enum(["cost", "size", "relevance"]).default("relevance"),
  selected: z.string().nullable().default(null),
  view: z.enum(["list", "map"]).default("list"),
  listingLayout: z.enum(["list", "grid"]).default("grid"),
  mapZoom: z.number().min(1).max(3).default(1),
});
export type DiscoverState = z.infer<typeof discoverStateSchema>;
export const defaultDiscoverState = discoverStateSchema.parse({});
