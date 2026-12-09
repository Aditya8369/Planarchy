import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import { describe, expect, it } from "vitest";
import { AgentTrioBoard } from "@/components/AgentTrioBoard";
import { runAgentTrio } from "@/lib/agents/orchestrator";

describe("AgentTrioBoard", () => {
  it("renders agent statuses, round reviews, collapsible trace, and passes axe audit", async () => {
    const user = userEvent.setup();
    const plan = await runAgentTrio({
      eventType: "College Fest",
      eventTitle: "Spring Fest",
      eventDate: "2026-12-28",
      startTime: "09:30",
      endTime: "19:30",
      budget: 50000,
      currency: "INR",
      guestCount: 250,
      venueOrFormat: "Quad",
      notes: "",
      executionMode: "demo",
    });

    const { container } = render(
      <AgentTrioBoard
        isRunning={false}
        mode={plan.modeUsed}
        modelName={plan.modelName}
        mastermindPlan={plan.mastermindPlan}
        reviewsByRound={plan.rounds.map((r) => ({
          round: r.round,
          review: r.review,
        }))}
        trace={plan.trace}
      />
    );

    const a11yResults = await axe.run(container, {
      rules: { "color-contrast": { enabled: false } },
    });
    expect(a11yResults.violations).toHaveLength(0);

    expect(screen.getByRole("status")).toHaveAttribute("aria-live", "polite");
    expect(screen.getByText(/Round 1 Review/i)).toBeInTheDocument();
    expect(screen.getByText(/Round 2 Review/i)).toBeInTheDocument();

    const traceToggle = screen.getByRole("button", {
      name: /Collaboration Feed/i,
    });
    expect(traceToggle).toHaveAttribute("aria-expanded", "true");
    await user.click(traceToggle);
    expect(traceToggle).toHaveAttribute("aria-expanded", "false");
  });
});
