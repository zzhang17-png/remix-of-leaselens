import { describe, it, expect } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import pilot from "../../../data/real-dtla/pilot-buildings.json";
import permissions from "../../../data/real-dtla/image-permissions.json";
import { COVER_IMAGES, coverImageFor } from "./cover-images";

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

  it("points each building at a file that exists, named after its building ID", () => {
    for (const [id, cover] of entries) {
      expect(cover.src).toBe(
        `/apartments/real/${id}${cover.src.slice(cover.src.lastIndexOf("."))}`,
      );
      expect(existsSync(resolve(root, "public", cover.src.slice(1)))).toBe(true);
    }
  });

  it("uses a file extension that matches the real format (no extensionless files)", () => {
    for (const [, cover] of entries) expect(cover.src).toMatch(/\.(jpe?g|webp|avif)$/);
  });

  it("labels the Alloy image as a rendering, not a photo", () => {
    expect(coverImageFor("dtla-alloy")?.kind).toBe("rendering");
    expect(coverImageFor("dtla-alloy")?.alt).toMatch(/rendering/i);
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
