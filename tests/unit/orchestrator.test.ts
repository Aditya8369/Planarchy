// @vitest-environment node
import { describe, expect, it } from "vitest";
import { runAgentTrio } from "@/lib/agents/orchestrator";
import { type StreamAgentEvent } from "@/lib/schemas/event-plan";

describe("Agent Trio Orchestrator", () => {
  it("executes Mastermind -> Workhorse -> Devil's Advocate rejection -> Workhorse fix -> Approval", async () => {
    const events: StreamAgentEvent[] = [];

    const plan = await runAgentTrio(
      {
        eventType: "College Cultural Fest",
        eventTitle: "",
        eventDate: "2026-12-29",
        startTime: "09:30",
        endTime: "19:30",
        budget: 120000,
        currency: "INR",
        guestCount: 300,
        venueOrFormat: "Main Auditorium",
        notes: "Needs vegetarian food stalls",
        executionMode: "demo",
      },
      {
        onEvent: (ev) => events.push(ev),
      }
    );

    expect(events[0]?.type).toBe("run_started");
    expect(events.some((e) => e.type === "mastermind_plan")).toBe(true);
    expect(events[events.length - 1]?.type).toBe("plan_completed");

    // Round 1 catches flaws & rejects; Round 2 fixes them & approves
    expect(plan.rounds.length).toBe(2);
    expect(plan.rounds[0].review.verdict).toBe("needs_revision");
    expect(plan.rounds[1].review.verdict).toBe("approved");
    expect(plan.metrics.issuesCaught).toBeGreaterThan(0);
    expect(plan.metrics.issuesResolved).toBeGreaterThan(0);
    expect(plan.metrics.totalAllocated).toBeLessThanOrEqual(plan.brief.budget);
  });
});
