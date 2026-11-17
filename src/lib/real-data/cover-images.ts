/**
 * Building cover images for real-data mode. Pure data and lookup only.
 *
 * Each entry is keyed by the pilot building_id, and each file was matched to that ID by filename
 * and checked visually. A building with no entry keeps the neutral placeholder. Lookups are by
 * building_id only, so a photo can never be shown for a different building.
 *
 * Rights: the operator permission grants are recorded in data/real-dtla/image-permissions.json.
 * Only buildings listed there as granted may appear in this map.
 */

import { LOCAL_PHOTOS_ENABLED } from "./flags";

export type CoverKind = "interior" | "exterior" | "rendering";

export interface CoverImage {
  /** path under public/, served by the app */
  src: string;
  kind: CoverKind;
  alt: string;
}

const dir = "/apartments/real";

export const COVER_IMAGES: Readonly<Record<string, CoverImage>> = {
  "dtla-717-olympic": {
    src: `${dir}/dtla-717-olympic.jpeg`,
    kind: "interior",
    alt: "Sample unit interior at 717 Olympic",
  },
  "dtla-aliso": {
    src: `${dir}/dtla-aliso.jpeg`,
    kind: "interior",
    alt: "Sample unit interior at Aliso Apartments",
  },
  "dtla-alloy": {
    src: `${dir}/dtla-alloy.jpeg`,
    kind: "rendering",
    alt: "Computer rendering of a unit at Alloy, not a photograph",
  },
  "dtla-amp-lofts": {
    src: `${dir}/dtla-amp-lofts.jpeg`,
    kind: "interior",
    alt: "Sample unit interior at AMP Lofts",
  },
  "dtla-artisan-on-2nd": {
    src: `${dir}/dtla-artisan-on-2nd.webp`,
    kind: "interior",
    alt: "Sample unit interior at Artisan on 2nd",
  },
  "dtla-ava-arts-district": {
    src: `${dir}/dtla-ava-arts-district.avif`,
    kind: "interior",
    alt: "Sample unit interior at AVA Arts District",
  },
  "dtla-ava-little-tokyo": {
    src: `${dir}/dtla-ava-little-tokyo.avif`,
    kind: "exterior",
    alt: "Building exterior of AVA Little Tokyo",
  },
  "dtla-circa-la": {
    src: `${dir}/dtla-circa-la.jpeg`,
    kind: "interior",
    alt: "Sample unit interior at Circa LA",
  },
  "dtla-garey-building": {
    src: `${dir}/dtla-garey-building.jpeg`,
    kind: "interior",
    alt: "Sample unit interior at Garey Building",
  },
  "dtla-milano-lofts": {
    src: `${dir}/dtla-milano-lofts.webp`,
    kind: "interior",
    alt: "Sample unit interior at Milano Lofts",
  },
  "dtla-pegasus": {
    src: `${dir}/dtla-pegasus.webp`,
    kind: "interior",
    alt: "Sample unit interior at Pegasus",
  },
  "dtla-sakura-crossing": {
    src: `${dir}/dtla-sakura-crossing.webp`,
    kind: "interior",
    alt: "Sample unit interior at Sakura Crossing",
  },
  "dtla-stoa": {
    src: `${dir}/dtla-stoa.webp`,
    kind: "interior",
    alt: "Sample unit interior at STOA",
  },
  "dtla-thea-at-metropolis": {
    src: `${dir}/dtla-thea-at-metropolis.jpeg`,
    kind: "interior",
    alt: "Sample unit interior at THEA at Metropolis",
  },
};

/**
 * The cover for a building, or null (the caller then uses the neutral placeholder). Returns null for
 * every building unless local photos are explicitly enabled, so the deployed app never references them.
 */
export function coverImageFor(buildingId: string): CoverImage | null {
  if (!LOCAL_PHOTOS_ENABLED) return null;
  return Object.prototype.hasOwnProperty.call(COVER_IMAGES, buildingId)
    ? COVER_IMAGES[buildingId]!
    : null;
}
