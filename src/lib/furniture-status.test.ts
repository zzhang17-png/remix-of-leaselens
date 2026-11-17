import { describe, expect, it } from "vitest";
import { furnitureStatus } from "./furniture-status";

describe("explicit apartment furniture status", () => {
  it("keeps unconfirmed status Not Specified", () => {
    expect(furnitureStatus({})).toBe("Not Specified");
    expect(furnitureStatus({ furnitureStatus: null })).toBe("Not Specified");
  });

  it.each(["Furnished", "Unfurnished", "Partially Furnished", "Not Specified"] as const)(
    "preserves explicit %s status",
    (status) => expect(furnitureStatus({ furnitureStatus: status })).toBe(status),
  );
});