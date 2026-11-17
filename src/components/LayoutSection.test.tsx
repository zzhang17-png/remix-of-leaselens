import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LayoutSection } from "./LayoutSection";
import { realUnitsFromDataset, type PilotDataset } from "@/lib/real-data/adapter";
import pilot from "../../data/real-dtla/pilot-buildings.json";
import type { Unit } from "@/lib/types";

const realUnits = realUnitsFromDataset(pilot as unknown as PilotDataset);
const first = realUnits[0];
if (!first) throw new Error("Official listing fixture is required");

function render(unit: Unit) {
  return renderToString(createElement(LayoutSection, { unit }));
}

describe("LayoutSection missing-data regression", () => {
  it.each(realUnits.map((unit) => [unit.id, unit] as const))("renders official unit %s", (_id, unit) => {
    expect(() => render(unit)).not.toThrow();
  });

  it.each([undefined, null, [], [null], [{ id: "partial" }]].map((windows) => ({ windows })))(
    "handles missing or incomplete window records: %j",
    ({ windows }) => {
      const unit = { ...first, sqft: null, windows } as unknown as Unit;
      expect(() => render(unit)).not.toThrow();
    },
  );

  it("renders a valid window even without a label or view description", () => {
    const unit = { ...first, windows: [{ id: "window", wall: "east" }] } as unknown as Unit;
    expect(() => render(unit)).not.toThrow();
  });
});