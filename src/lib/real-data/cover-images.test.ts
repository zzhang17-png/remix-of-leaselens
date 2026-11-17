import { describe, it, expect } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import pilot from "../../../data/real-dtla/pilot-buildings.json";
import permissions from "../../../data/real-dtla/image-permissions.json";
import { COVER_IMAGES, coverImageFor } from "./cover-images";
import { LOCAL_PHOTOS_ENABLED } from "./flags";

const root = resolve(__dirname, "../../..");
const buildingIds = new Set(
  (pilot as unknown as { buildings: { building_id: string }[] }).buildings.map(
    (b) => b.building_id,
  ),
);

describe("building cover images", () => {
  const entries = Object.entries(COVER_IMAGES);

  it("maps only real pilot buildings", () => {
    for (const [id] of entries) expect(buildingIds.has(id)).toBe(true);
  });

  it("names each file after its building ID", () => {
    for (const [id, cover] of entries) {
      expect(cover.src).toBe(
        `/apartments/real/${id}${cover.src.slice(cover.src.lastIndexOf("."))}`,
      );
    }
  });

  // Local photos are not in Git, so a fresh clone has no files. The file check runs only when they are enabled.
  it.skipIf(!LOCAL_PHOTOS_ENABLED)("points each building at a file that exists when local photos are enabled", () => {
    for (const [, cover] of entries) {
      expect(existsSync(resolve(root, "public", cover.src.slice(1)))).toBe(true);
    }
  });

  it("references no local photo by default (deployed build)", () => {
    if (LOCAL_PHOTOS_ENABLED) return;
    for (const [id] of entries) expect(coverImageFor(id)).toBeNull();
  });

  it("uses a file extension that matches the real format (no extensionless files)", () => {
    for (const [, cover] of entries) expect(cover.src).toMatch(/\.(jpe?g|webp|avif)$/);
  });

  it("labels the Alloy image as a rendering, not a photo", () => {
    expect(COVER_IMAGES["dtla-alloy"]?.kind).toBe("rendering");
    expect(COVER_IMAGES["dtla-alloy"]?.alt).toMatch(/rendering/i);
  });

  it("gives no cover to buildings without an approved image", () => {
    expect(coverImageFor("dtla-the-eden")).toBeNull();
    expect(coverImageFor("dtla-hikari")).toBeNull();
    expect(coverImageFor("not-a-building")).toBeNull();
  });

  it("only maps buildings whose permission grant is recorded", () => {
    const granted = new Set(
      (permissions as unknown as { grants: { building_id: string }[] }).grants.map(
        (g) => g.building_id,
      ),
    );
    for (const [id] of entries) expect(granted.has(id)).toBe(true);
    expect(granted.size).toBe(entries.length);
  });
});
