import { describe, expect, it } from "vitest";
import { getTripDurationDays } from "./tripDates";

describe("getTripDurationDays", () => {
  it("counts the trip duration including the first and last day", () => {
    expect(
      getTripDurationDays({
        startDate: "2026-07-10",
        endDate: "2026-07-20"
      })
    ).toBe(11);
  });

  it("counts duration across year boundaries", () => {
    expect(
      getTripDurationDays({
        startDate: "2026-12-26",
        endDate: "2027-01-04"
      })
    ).toBe(10);
  });

  it("uses the fallback duration when dates are incomplete or invalid", () => {
    expect(getTripDurationDays({ startDate: "2026-07-10" })).toBe(15);
    expect(
      getTripDurationDays({
        startDate: "2026-07-20",
        endDate: "2026-07-10"
      })
    ).toBe(15);
  });
});
