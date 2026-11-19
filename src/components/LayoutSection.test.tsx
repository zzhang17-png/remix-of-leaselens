import { describe, expect, it } from "vitest";
import { renderToString } from "react-dom/server";
import pilot from "../../data/real-dtla/pilot-buildings.json";
import { realUnitsFromDataset, type PilotDataset } from "@/lib/real-data/adapter";
import { LayoutSection } from "./LayoutSection";

describe("layout availability", () => {
  it("renders the reported AVA unit without inventing missing windows", () => {
    const unit = realUnitsFromDataset(pilot as unknown as PilotDataset)
      .find((listing) => listing.id === "dtla-ava-little-tokyo-00a-a518");
    if (!unit) throw new Error("Regression listing is missing");
    expect(unit.windows).toEqual([]);
    expect(() => renderToString(<LayoutSection unit={unit} />)).not.toThrow();
    expect(unit.windows).toEqual([]);
  });

  it("renders layouts for every real unit with unavailable window data", () => {
    const units = realUnitsFromDataset(pilot as unknown as PilotDataset);
    expect(units).toHaveLength(66);
    for (const unit of units) {
      expect(() => renderToString(<LayoutSection unit={unit} />)).not.toThrow();
    }
  });
});