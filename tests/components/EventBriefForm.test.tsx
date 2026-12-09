import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import { describe, expect, it, vi } from "vitest";
import { EventBriefForm } from "@/components/EventBriefForm";

describe("EventBriefForm", () => {
  it("validates invalid input accessibly and submits valid event briefs", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();

    const { container } = render(
      <EventBriefForm
        isRunning={false}
        serverGeminiConfigured={false}
        onSubmit={onSubmit}
      />
    );

    // Run axe accessibility audit on initial render (color-contrast disabled in jsdom)
    const a11yResults = await axe.run(container, {
      rules: { "color-contrast": { enabled: false } },
    });
    expect(a11yResults.violations).toHaveLength(0);

    // Clear event type to trigger validation error
    const eventTypeInput = screen.getByLabelText(/Event Type/i);
    await user.clear(eventTypeInput);
    await user.click(screen.getByRole("button", { name: /Launch Agent Trio/i }));

    expect(onSubmit).not.toHaveBeenCalled();
    expect(eventTypeInput).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByText(/at least 2 characters/i)).toBeInTheDocument();

    // Apply preset and submit cleanly
    await user.click(screen.getByRole("button", { name: "College Fest" }));
    await user.click(screen.getByRole("button", { name: /Launch Agent Trio/i }));

    expect(onSubmit).toHaveBeenCalledTimes(1);
    const submittedBrief = onSubmit.mock.calls[0][0];
    expect(submittedBrief.currency).toBe("INR");
    expect(submittedBrief.guestCount).toBe(450);
  });
});
