import { describe, expect, it } from "vitest";
import { normalizeCompareIds, toggleCompareId } from "./compare-selection";

describe("manual comparison selections", () => {
  it("starts empty rather than populating recommendations", () => {
    expect(normalizeCompareIds(undefined)).toEqual([]);
  });
  it("avoids duplicate apartments", () => {
    expect(normalizeCompareIds(["olive", "olive", "juniper"])).toEqual(["olive", "juniper"]);
  });
  it("keeps three apartments without replacing one when a fourth is added", () => {
    expect(toggleCompareId(["olive", "juniper", "solana"], "fourth")).toEqual(["olive", "juniper", "solana"]);
  });
  it("removes only the explicitly selected apartment", () => {
    expect(toggleCompareId(["olive", "juniper"], "olive")).toEqual(["juniper"]);
  });
  it("restores selections from serialized browser storage", () => {
    expect(normalizeCompareIds(JSON.parse(JSON.stringify(["olive", "juniper"])))).toEqual(["olive", "juniper"]);
  });
  it("can clear every apartment", () => {
    expect(normalizeCompareIds([])).toEqual([]);
  });
});