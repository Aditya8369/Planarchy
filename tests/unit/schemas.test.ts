// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  EventBriefInputSchema,
  formatCurrency,
  isValidIsoDate,
  timeToMinutes,
} from "@/lib/schemas/event-plan";

describe("EventBriefInputSchema and helpers", () => {
  it("validates calendar dates strictly", () => {
    expect(isValidIsoDate("2026-12-20")).toBe(true);
    expect(isValidIsoDate("2026-02-30")).toBe(false);
    expect(isValidIsoDate("20-12-2026")).toBe(false);
  });

  it("converts 24-hour times to minutes", () => {
    expect(timeToMinutes("00:00")).toBe(0);
    expect(timeToMinutes("14:30")).toBe(870);
    expect(timeToMinutes("25:00")).toBe(-1);
  });

  it("accepts a valid brief and rejects endTime <= startTime", () => {
    const valid = EventBriefInputSchema.safeParse({
      eventType: "College Fest",
      eventDate: "2026-12-25",
      startTime: "09:00",
      endTime: "18:00",
      budget: 50000,
      currency: "INR",
      guestCount: 250,
    });
    expect(valid.success).toBe(true);

    const invalidTime = EventBriefInputSchema.safeParse({
      eventType: "Workshop",
      eventDate: "2026-12-25",
      startTime: "18:00",
      endTime: "10:00",
      budget: 1000,
      currency: "USD",
      guestCount: 30,
    });
    expect(invalidTime.success).toBe(false);
  });

  it("formats currencies accurately", () => {
    expect(formatCurrency(1500, "USD")).toContain("1,500");
    expect(formatCurrency(250000, "INR")).toContain("₹");
  });
});
