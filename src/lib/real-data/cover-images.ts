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

import olympic from "@/assets/buildings/dtla-717-olympic.jpeg.asset.json";
import aliso from "@/assets/buildings/dtla-aliso.jpeg.asset.json";
import alloy from "@/assets/buildings/dtla-alloy.jpeg.asset.json";
import amp from "@/assets/buildings/dtla-amp-lofts.jpeg.asset.json";
import arts from "@/assets/buildings/dtla-ava-arts-district.avif.asset.json";
import tokyo from "@/assets/buildings/dtla-ava-little-tokyo.avif.asset.json";
import circa from "@/assets/buildings/dtla-circa-la.jpeg.asset.json";
import garey from "@/assets/buildings/dtla-garey-building.jpeg.asset.json";
import thea from "@/assets/buildings/dtla-thea-at-metropolis.jpeg.asset.json";

export type CoverKind = "interior" | "exterior" | "rendering";

export interface CoverImage {
  /** Verified uploaded image served through Lovable Assets. */
  src: string;
  kind: CoverKind;
  alt: string;
}

export const COVER_IMAGES: Readonly<Record<string, CoverImage>> = {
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
