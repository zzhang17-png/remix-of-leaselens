import { describe, expect, it } from "vitest";
import { units } from "./data";
import { emptyMock } from "./mock-tools";
import {
  confirmTourBooking,
  formatTourDate,
  formatTourTime,
  sampleTourAvailability,
  tourThreadId,
  validTourContact,
  type TourBookingInput,
} from "./tour-booking";

const unit = units[0]!;
const booking: TourBookingInput = {
  id: "booking-1",
  unitId: unit.id,
  date: "2026-11-20",
  time: "13:00",
  name: "Ada Renter",
  email: "ada@example.com",
  phone: "213-555-0100",
  checklist: [],
};

describe("simulated tour booking", () => {
  it("offers three future sample dates with three times each", () => {
    const availability = sampleTourAvailability(new Date(2026, 10, 19));
    expect(availability).toEqual([
      { date: "2026-11-20", times: ["10:00", "13:00", "16:00"] },
      { date: "2026-11-21", times: ["10:00", "13:00", "16:00"] },
      { date: "2026-11-23", times: ["10:00", "13:00", "16:00"] },
    ]);
    expect(formatTourDate("2026-11-20")).toContain("November 20, 2026");
    expect(formatTourTime("13:00")).toBe("1:00 PM");
  });

  it("requires a name and valid email before confirmation", () => {
    expect(validTourContact({ name: "Ada", email: "ada@example.com", phone: "" })).toBe(true);
    expect(validTourContact({ name: "", email: "ada@example.com", phone: "" })).toBe(false);
    expect(validTourContact({ name: "Ada", email: "not-an-email", phone: "" })).toBe(false);
  });

  it("creates one canonical visit and one incoming inbox confirmation with all details", () => {
    const result = confirmTourBooking(emptyMock, unit, booking);
    expect(result.visits).toHaveLength(1);
    expect(result.visits[0]).toMatchObject({
      id: booking.id,
      unitId: unit.id,
      date: booking.date,
      time: booking.time,
      status: "Planned",
    });
    const thread = result.threads.find((item) => item.id === tourThreadId(booking.id));
    expect(thread?.messages).toHaveLength(1);
    expect(thread?.messages[0]?.direction).toBe("incoming");
    expect(thread?.messages[0]?.body).toContain(unit.building);
    expect(thread?.messages[0]?.body).toContain("November 20, 2026");
    expect(thread?.messages[0]?.body).toContain("1:00 PM");
    expect(thread?.messages[0]?.body).toContain("Ada Renter");
    expect(thread?.messages[0]?.body).toContain("ada@example.com");
    expect(thread?.messages[0]?.body).toContain("213-555-0100");
    expect(thread?.messages[0]?.body).toContain("DEMO ONLY");
  });

  it("does not duplicate the visit or inbox message when the same booking is retried", () => {
    const once = confirmTourBooking(emptyMock, unit, booking);
    const twice = confirmTourBooking(once, unit, booking);
    expect(twice).toBe(once);
    expect(twice.visits).toHaveLength(1);
    expect(twice.threads.filter((thread) => thread.id === tourThreadId(booking.id))).toHaveLength(
      1,
    );
  });
});
