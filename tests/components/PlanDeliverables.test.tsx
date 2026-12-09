import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import { describe, expect, it, vi } from "vitest";
import { PlanDeliverables } from "@/components/PlanDeliverables";
import { runAgentTrio } from "@/lib/agents/orchestrator";

describe("PlanDeliverables", () => {
  it("supports keyboard-accessible tabs, checklist toggling, and passes axe audit", async () => {
    const user = userEvent.setup();
    const onToggle = vi.fn();

    const plan = await runAgentTrio({
      eventType: "Tech Workshop",
      eventTitle: "AI Builder Workshop",
      eventDate: "2026-12-28",
      startTime: "10:00",
      endTime: "16:00",
      budget: 2000,
      currency: "USD",
      guestCount: 60,
      venueOrFormat: "Room 204",
      notes: "",
      executionMode: "demo",
    });

    const { container } = render(
      <PlanDeliverables plan={plan} onToggleChecklist={onToggle} />
    );

    const a11yResults = await axe.run(container, {
      rules: { "color-contrast": { enabled: false } },
    });
    expect(a11yResults.violations).toHaveLength(0);

    const scheduleTab = screen.getByRole("tab", { name: /Schedule/i });
    const budgetTab = screen.getByRole("tab", { name: /Budget Split/i });
    const checklistTab = screen.getByRole("tab", { name: /Action Checklist/i });

    expect(scheduleTab).toHaveAttribute("aria-selected", "true");

    // Keyboard ArrowRight moves focus & activates Budget tab
    scheduleTab.focus();
    await user.keyboard("{ArrowRight}");
    expect(budgetTab).toHaveAttribute("aria-selected", "true");
    const budgetPanel = screen.getByRole("tabpanel", { name: /Budget Split/i });
    expect(within(budgetPanel).getByText("Contingency Reserve")).toBeVisible();

    // Switch to Checklist and toggle an item
    await user.click(checklistTab);
    const firstCheckbox = screen.getAllByRole("checkbox")[0];
    await user.click(firstCheckbox);
    expect(onToggle).toHaveBeenCalledTimes(1);
  });
});
