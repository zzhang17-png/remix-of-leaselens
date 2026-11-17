/**
 * Building cover images for real-data mode. Pure data and lookup only.
 *
 * Each entry is keyed by the pilot building_id, matched by filename or explicit user assignment
 * and checked visually. A building with no entry keeps the neutral placeholder. Lookups are by
 * building_id only, so a photo can never be shown for a different building.
 *
 * Rights: the operator permission grants are recorded in data/real-dtla/image-permissions.json.
 * Only buildings listed there as granted may appear in this map.
 */

import olympic from "@/assets/buildings/dtla-717-olympic.jpeg.asset.json";
import aliso from "@/assets/buildings/dtla-aliso.jpeg.asset.json";
import alloy from "@/assets/buildings/dtla-alloy.jpeg.asset.json";
import amp from "@/assets/buildings/dtla-amp-lofts.jpeg.asset.json";
import arts from "@/assets/buildings/dtla-ava-arts-district.avif.asset.json";
import tokyo from "@/assets/buildings/dtla-ava-little-tokyo.avif.asset.json";
import circa from "@/assets/buildings/dtla-circa-la.jpeg.asset.json";
import garey from "@/assets/buildings/dtla-garey-building.jpeg.asset.json";
import thea from "@/assets/buildings/dtla-thea-at-metropolis.jpeg.asset.json";
import artisan from "@/assets/buildings/dtla-artisan-on-2nd.webp.asset.json";
import milano from "@/assets/buildings/dtla-milano-lofts.webp.asset.json";
import pegasus from "@/assets/buildings/dtla-pegasus.webp.asset.json";
import sakura from "@/assets/buildings/dtla-sakura-crossing.webp.asset.json";
import stoa from "@/assets/buildings/dtla-stoa.webp.asset.json";
import eden from "@/assets/buildings/dtla-the-eden.png.asset.json";

export type CoverKind = "interior" | "exterior" | "rendering";

export interface CoverImage {
  /** Verified uploaded image served through Lovable Assets. */
  src: string;
  kind: CoverKind;
  alt: string;
}

export const COVER_IMAGES: Readonly<Record<string, CoverImage>> = {
  "dtla-the-eden": {
    src: eden.url,
    kind: "interior",
    alt: "User-supplied sample bedroom interior for The Eden",
  },
  "dtla-artisan-on-2nd": {
    src: artisan.url,
    kind: "interior",
    alt: "Sample unit interior at Artisan on 2nd Apartments",
  },
  "dtla-milano-lofts": {
    src: milano.url,
    kind: "interior",
    alt: "Sample unit interior at Milano Lofts Apartments",
  },
  "dtla-pegasus": {
    src: pegasus.url,
    kind: "interior",
    alt: "Sample unit interior at Pegasus Apartments",
  },
  "dtla-sakura-crossing": {
    src: sakura.url,
    kind: "interior",
    alt: "Sample unit interior at Sakura Crossing Apartments",
  },
  "dtla-stoa": {
    src: stoa.url,
    kind: "interior",
    alt: "Sample unit interior at STOA Apartments",
  },
  "dtla-717-olympic": {
    src: olympic.url,
    kind: "interior",
    alt: "Sample unit interior at 717 Olympic",
  },
  "dtla-aliso": {
    src: aliso.url,
    kind: "interior",
    alt: "Sample unit interior at Aliso Apartments",
  },
  "dtla-alloy": {
    src: alloy.url,
    kind: "rendering",
    alt: "Computer rendering of a unit at Alloy, not a photograph",
  },
  "dtla-amp-lofts": {
    src: amp.url,
    kind: "interior",
    alt: "Sample unit interior at AMP Lofts",
  },
  "dtla-ava-arts-district": {
    src: arts.url,
    kind: "interior",
    alt: "Sample unit interior at AVA Arts District",
  },
  "dtla-ava-little-tokyo": {
    src: tokyo.url,
    kind: "exterior",
    alt: "Building exterior of AVA Little Tokyo",
  },
  "dtla-circa-la": {
    src: circa.url,
    kind: "interior",
    alt: "Sample unit interior at Circa LA",
  },
  "dtla-garey-building": {
    src: garey.url,
    kind: "interior",
    alt: "Sample unit interior at Garey Building",
  },
  "dtla-thea-at-metropolis": {
    src: thea.url,
    kind: "interior",
    alt: "Sample unit interior at THEA at Metropolis",
  },
};

/**
 * The verified cover for a building, or null when the upload is unavailable.
 */
export function coverImageFor(buildingId: string): CoverImage | null {
  return Object.prototype.hasOwnProperty.call(COVER_IMAGES, buildingId)
    ? COVER_IMAGES[buildingId] ?? null
    : null;
}
