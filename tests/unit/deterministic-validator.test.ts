// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  type DevilsAdvocateReview,
  type EventBriefInput,
  type EventPlanDraft,
} from "@/lib/schemas/event-plan";
import {
  computeBudgetSummary,
  mergeReviews,
  runDeterministicAudit,
} from "@/lib/validators/deterministic";

const baseBrief: EventBriefInput = {
  eventType: "Tech Workshop",
  eventTitle: "",
  eventDate: "2026-12-28",
  startTime: "10:00",
  endTime: "16:00",
  budget: 1000,
  currency: "USD",
  guestCount: 120,
  venueOrFormat: "Main Hall",
  notes: "",
  executionMode: "demo",
};

function makeCleanDraft(): EventPlanDraft {
  return {
    schedule: [
      {
        id: "sch-1",
        startTime: "09:00",
        endTime: "10:00",
        title: "Setup",
        description: "Load-in",
        location: "Main Hall",
        owner: "Ops",
        category: "setup",
      },
      {
        id: "sch-2",
        startTime: "10:00",
        endTime: "13:00",
        title: "Workshop Morning",
        description: "Core lab",
        location: "Main Hall",
        owner: "Lead",
        category: "main",
      },
      {
        id: "sch-3",
        startTime: "13:00",
        endTime: "14:00",
        title: "Lunch Break",
        description: "Food",
        location: "Lobby",
        owner: "Catering",
        category: "break",
      },
      {
        id: "sch-4",
        startTime: "16:00",
        endTime: "16:45",
        title: "Teardown",
        description: "Strike",
        location: "Main Hall",
        owner: "Ops",
        category: "teardown",
      },
    ],
    budget: {
      contingencyReserve: 100,
      items: [
        {
          id: "bud-1",
          category: "Venue",
          item: "Hall rental",
          amount: 400,
          rationale: "Space",
          priority: "essential",
        },
        {
          id: "bud-2",
          category: "Catering",
          item: "Lunch boxes",
          amount: 350,
          rationale: "Meals",
          priority: "essential",
        },
        {
          id: "bud-3",
          category: "Check-in & Staffing",
          item: "Registration badges & ushers",
          amount: 150,
          rationale: "120 guests",
          priority: "recommended",
        },
      ],
    },
    checklist: [
      {
        id: "chk-1",
        phase: "pre-event",
        dueRelative: "T-14d",
        task: "Confirm venue",
        owner: "Ops",
        priority: "high",
        category: "Venue",
        completed: false,
        verificationNote: "Signed contract",
      },
      {
        id: "chk-2",
        phase: "day-of",
        dueRelative: "T-1h",
        task: "Open registration check-in desk",
        owner: "Reg Lead",
        priority: "high",
        category: "Check-in",
        completed: false,
        verificationNote: "Badges ready",
      },
      {
        id: "chk-3",
        phase: "day-of",
        dueRelative: "T-30m",
        task: "AV check",
        owner: "AV",
        priority: "high",
        category: "Tech",
        completed: false,
        verificationNote: "Mic tested",
      },
      {
        id: "chk-4",
        phase: "day-of",
        dueRelative: "T+0",
        task: "Serve refreshments",
        owner: "Host",
        priority: "medium",
        category: "Food",
        completed: false,
        verificationNote: "Dietary labels placed",
      },
      {
        id: "chk-5",
        phase: "post-event",
        dueRelative: "T+1d",
        task: "Reconcile invoices",
        owner: "Finance",
        priority: "medium",
        category: "Wrap-up",
        completed: false,
        verificationNote: "Ledger closed",
      },
    ],
  };
}

describe("deterministic validator", () => {
  it("passes a clean, reconciled draft with zero blocking issues", () => {
    const draft = makeCleanDraft();
    const summary = computeBudgetSummary(draft, baseBrief.budget);
    expect(summary.totalAllocated).toBe(1000);
    expect(summary.isOverBudget).toBe(false);

    const issues = runDeterministicAudit(draft, baseBrief);
    expect(issues.filter((i) => i.severity !== "minor")).toHaveLength(0);
  });

  it("flags over-budget totals, schedule overlaps, and missing teardown", () => {
    const draft = makeCleanDraft();
    draft.budget.items[1].amount = 800; // pushes total to 1450 > 1000
    draft.schedule = draft.schedule.filter((s) => s.category !== "teardown");
    draft.schedule.push({
      id: "sch-clash",
      startTime: "11:00",
      endTime: "12:00",
      title: "Clashing Keynote",
      description: "Overlaps Workshop Morning",
      location: "Main Hall",
      owner: "Lead",
      category: "main",
    });

    const issues = runDeterministicAudit(draft, baseBrief);
    expect(issues.some((i) => i.title.includes("Budget ceiling exceeded"))).toBe(true);
    expect(issues.some((i) => i.title.includes("Schedule clash"))).toBe(true);
    expect(issues.some((i) => i.title.includes("Missing setup or teardown"))).toBe(true);
  });

  it("overrides an optimistic AI approval when deterministic blocking issues exist", () => {
    const draft = makeCleanDraft();
    draft.budget.items[0].amount = 900; // over budget
    const detIssues = runDeterministicAudit(draft, baseBrief);

    const optimisticAiReview: DevilsAdvocateReview = {
      verdict: "approved",
      confidenceScore: 95,
      summary: "Looks great!",
      strengths: ["Nice structure"],
      issues: [],
    };

    const merged = mergeReviews(optimisticAiReview, detIssues);
    expect(merged.verdict).toBe("needs_revision");
    expect(merged.confidenceScore).toBeLessThanOrEqual(74);
  });
});
