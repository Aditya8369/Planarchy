// @vitest-environment node
import { describe, expect, it } from "vitest";
import { runAgentTrio } from "@/lib/agents/orchestrator";
import {
  exportBudgetAndChecklistCsv,
  exportPlanAsJson,
  exportPlanAsMarkdown,
} from "@/lib/export/exporters";

describe("plan exporters", () => {
  it("exports Markdown, CSV (with formula-injection neutralization), and JSON", async () => {
    const plan = await runAgentTrio({
      eventType: "College Fest",
      eventTitle: "",
      eventDate: "2026-12-28",
      startTime: "09:00",
      endTime: "18:00",
      budget: 100000,
      currency: "INR",
      guestCount: 200,
      venueOrFormat: "Quad",
      notes: "",
      executionMode: "demo",
    });

    // Inject potentially unsafe formula string into an item to verify CSV sanitization
    plan.finalDraft.budget.items[0].item = "=SUM(A1:A2)";

    const md = exportPlanAsMarkdown(plan);
    expect(md).toContain(plan.mastermindPlan.eventTitle);
    expect(md).toContain("## Schedule");
    expect(md).toContain("## Budget Split");

    const csv = exportBudgetAndChecklistCsv(plan);
    expect(csv).toContain("'=SUM(A1:A2)");

    const json = exportPlanAsJson(plan);
    const parsed = JSON.parse(json);
    expect(parsed.id).toBe(plan.id);
  });
});
