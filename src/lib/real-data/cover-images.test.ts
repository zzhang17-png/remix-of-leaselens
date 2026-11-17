import { describe, it, expect } from "vitest";
import pilot from "../../../data/real-dtla/pilot-buildings.json";
import permissions from "../../../data/real-dtla/image-permissions.json";
import { COVER_IMAGES, coverImageFor } from "./cover-images";

const expected = [
  ["dtla-ava-arts-district", "dtla-ava-arts-district.avif"],
  ["dtla-ava-little-tokyo", "dtla-ava-little-tokyo.avif"],
  ["dtla-717-olympic", "dtla-717-olympic.jpeg"],
  ["dtla-amp-lofts", "dtla-amp-lofts.jpeg"],
  ["dtla-aliso", "dtla-aliso.jpeg"],
  ["dtla-alloy", "dtla-alloy.jpeg"],
  ["dtla-thea-at-metropolis", "dtla-thea-at-metropolis.jpeg"],
  ["dtla-garey-building", "dtla-garey-building.jpeg"],
  ["dtla-circa-la", "dtla-circa-la.jpeg"],
  ["dtla-artisan-on-2nd", "dtla-artisan-on-2nd.webp"],
  ["dtla-milano-lofts", "dtla-milano-lofts.webp"],
  ["dtla-pegasus", "dtla-pegasus.webp"],
  ["dtla-sakura-crossing", "dtla-sakura-crossing.webp"],
  ["dtla-stoa", "dtla-stoa.webp"],
  ["dtla-the-eden", "dtla-the-eden.png"],
];

describe("verified building cover mappings", () => {
  for (const [id, filename] of expected) {
    it(`maps ${id} to exactly ${filename}`, () => {
      const cover = coverImageFor(id ?? "");
      expect(cover?.src.split("/").at(-1)).toBe(filename);
      expect(cover?.src).toMatch(/^\/__l5e\/assets-v1\//);
    });
  }

  for (const id of ["unknown"]) {
    it(`keeps ${id} on the placeholder without an available upload`, () => {
      expect(coverImageFor(id)).toBeNull();
    });
  }

  it("maps only pilot buildings with recorded demo-use grants", () => {
    const ids = new Set(pilot.buildings.map((building) => building.building_id));
    const granted = new Set(permissions.grants.map((grant) => grant.building_id));
    expect(Object.keys(COVER_IMAGES)).toHaveLength(15);
    for (const id of Object.keys(COVER_IMAGES)) {
      expect(ids.has(id)).toBe(true);
      expect(granted.has(id)).toBe(true);
    }
  });

  it("keeps Alloy classified as a rendering", () => {
    expect(coverImageFor("dtla-alloy")?.kind).toBe("rendering");
  });
});