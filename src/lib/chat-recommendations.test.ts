import { describe, expect, it } from "vitest";
import { chatRecommendations } from "./chat-recommendations";
import { units } from "./data";
import { emptyCriteria } from "./apartment-search";

describe("interactive chat recommendations", () => {
  it("renders no more than three known apartments in the returned order", () => {
    const first = units[0];
    if (!first) throw new Error("Expected demo listings");
    const source = [...units, { ...first, id: "extra" }];
    const ids = ["extra", ...units.map((unit) => unit.id)];
    expect(
      chatRecommendations({ matchedIds: ids, criteria: emptyCriteria }, source).map(
        (match) => match.unit.id,
      ),
    ).toEqual(ids.slice(0, 3));
  });
  it("never renders invented IDs or duplicate apartments", () => {
    const id = units[0]?.id ?? "missing";
    expect(
      chatRecommendations({ matchedIds: ["invented", id, id], criteria: emptyCriteria }, units).map(
        (match) => match.unit.id,
      ),
    ).toEqual([id]);
  });
  it("keeps hard-budget violations out of recommendation cards", () => {
    expect(
      chatRecommendations(
        { matchedIds: units.map((unit) => unit.id), criteria: { ...emptyCriteria, budget: 2500 } },
        units,
      ).map((match) => match.unit.id),
    ).toEqual(["olive-306"]);
  });
});
