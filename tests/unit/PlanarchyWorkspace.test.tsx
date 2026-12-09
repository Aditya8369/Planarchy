import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PlanarchyWorkspace } from "@/components/PlanarchyWorkspace";
import { runAgentTrio } from "@/lib/agents/orchestrator";
import { type StreamAgentEvent } from "@/lib/schemas/event-plan";

describe("PlanarchyWorkspace end-to-end UI flow", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  it("streams SSE plan generation, renders deliverables, toggles checklist, and passes axe audit", async () => {
    const user = userEvent.setup();
    const events: StreamAgentEvent[] = [];

    const plan = await runAgentTrio(
      {
        eventType: "Hands-On AI Engineering Workshop",
        eventTitle: "",
        eventDate: "2026-12-28",
        startTime: "10:00",
        endTime: "16:30",
        budget: 1800,
        currency: "USD",
        guestCount: 60,
        venueOrFormat: "Innovation Seminar Hall",
        notes: "",
        executionMode: "demo",
      },
      { onEvent: (e) => events.push(e) }
    );

    const sseBody = events
      .map((ev) => `data: ${JSON.stringify(ev)}\n\n`)
      .join("");
    const encoder = new TextEncoder();

    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async (input, init) => {
        const url = typeof input === "string" ? input : input.toString();

        if (url.endsWith("/api/health")) {
          return new Response(
            JSON.stringify({
              status: "ok",
              serverGeminiConfigured: false,
              defaultModel: "gemini-2.5-flash",
            }),
            { status: 200 }
          );
        }

        if (url.endsWith("/api/plans")) {
          return new Response(JSON.stringify({ plans: [] }), { status: 200 });
        }

        if (url.endsWith("/api/plan") && init?.method === "POST") {
          const stream = new ReadableStream({
            start(controller) {
              controller.enqueue(encoder.encode(sseBody));
              controller.close();
            },
          });
          return new Response(stream, {
            status: 200,
            headers: { "Content-Type": "text/event-stream" },
          });
        }

        if (url.includes("/api/plans/") && init?.method === "PATCH") {
          return new Response(JSON.stringify({ plan }), { status: 200 });
        }

        return new Response("Not Found", { status: 404 });
      });

    const { container } = render(<PlanarchyWorkspace />);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith("/api/health");
    });

    await user.click(
      screen.getByRole("button", { name: /Launch Agent Trio/i })
    );

    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: plan.mastermindPlan.eventTitle })
      ).toBeInTheDocument();
    });

    // Switch to checklist and toggle an item -> triggers PATCH
    await user.click(screen.getByRole("tab", { name: /Action Checklist/i }));
    const checkbox = screen.getAllByRole("checkbox")[0];
    await user.click(checkbox);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        `/api/plans/${plan.id}`,
        expect.objectContaining({ method: "PATCH" })
      );
    });

    const a11yResults = await axe.run(container, {
      rules: { "color-contrast": { enabled: false } },
    });
    expect(a11yResults.violations).toHaveLength(0);
  });
});
