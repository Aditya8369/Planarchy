// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { type EventBriefInput } from "@/lib/schemas/event-plan";

const generateContentMock = vi.fn();

vi.mock("@google/genai", () => ({
  GoogleGenAI: class MockGoogleGenAI {
    models = {
      generateContent: generateContentMock,
    };
  },
}));

const sampleBrief: EventBriefInput = {
  eventType: "Tech Workshop",
  eventTitle: "Gemini Agents Lab",
  eventDate: "2026-12-28",
  startTime: "10:00",
  endTime: "16:00",
  budget: 1500,
  currency: "USD",
  guestCount: 50,
  venueOrFormat: "Room 301",
  notes: "Power strips needed",
  executionMode: "gemini",
};

describe("GeminiAgentProvider", () => {
  beforeEach(() => {
    generateContentMock.mockReset();
  });

  it("strips $schema from responseJsonSchema, parallelizes Round 1 steps, and retries invalid JSON", async () => {
    const { GeminiAgentProvider } = await import("@/lib/ai/gemini-provider");
    const provider = new GeminiAgentProvider("AIzaSyD-1234567890abcdefghij");

    // 1. Mastermind: first attempt returns invalid JSON, second attempt succeeds
    generateContentMock
      .mockResolvedValueOnce({ text: "not-valid-json" })
      .mockResolvedValueOnce({
        text: JSON.stringify({
          eventTitle: "Gemini Agents Lab",
          strategySummary: "Plan a 50-person workshop within $1,500.",
          keyConstraints: ["Cap $1,500", "50 guests"],
          steps: [
            {
              id: "step-1",
              domain: "schedule",
              title: "Draft schedule",
              instructions: "Create schedule blocks",
              targetCriteria: "No overlaps",
              assignedTo: "workhorse",
            },
            {
              id: "step-2",
              domain: "budget",
              title: "Draft budget",
              instructions: "Split $1,500",
              targetCriteria: "Sum <= $1,500",
              assignedTo: "workhorse",
            },
            {
              id: "step-3",
              domain: "checklist",
              title: "Draft checklist",
              instructions: "Cover 3 phases",
              targetCriteria: "All phases present",
              assignedTo: "workhorse",
            },
          ],
        }),
      });

    const mastermindPlan = await provider.planWithMastermind(sampleBrief);
    expect(mastermindPlan.steps).toHaveLength(3);
    expect(generateContentMock).toHaveBeenCalledTimes(2);

    const firstConfig = generateContentMock.mock.calls[0][0].config;
    expect(firstConfig.responseMimeType).toBe("application/json");
    expect(firstConfig.responseJsonSchema).not.toHaveProperty("$schema");

    // 2. Workhorse Round 1 parallel calls (schedule, budget, checklist)
    generateContentMock
      .mockResolvedValueOnce({
        text: JSON.stringify({
          schedule: [
            {
              id: "sch-1",
              startTime: "09:00",
              endTime: "10:00",
              title: "Setup",
              description: "Prep hall",
              location: "Room 301",
              owner: "Ops",
              category: "setup",
            },
            {
              id: "sch-2",
              startTime: "10:00",
              endTime: "15:30",
              title: "Main Workshop",
              description: "Hands-on lab",
              location: "Room 301",
              owner: "Instructor",
              category: "main",
            },
            {
              id: "sch-3",
              startTime: "16:00",
              endTime: "16:30",
              title: "Teardown",
              description: "Pack gear",
              location: "Room 301",
              owner: "Ops",
              category: "teardown",
            },
          ],
        }),
      })
      .mockResolvedValueOnce({
        text: JSON.stringify({
          contingencyReserve: 150,
          items: [
            {
              id: "bud-1",
              category: "Venue",
              item: "Room rental",
              amount: 500,
              rationale: "Half-day booking",
              priority: "essential",
            },
            {
              id: "bud-2",
              category: "Catering",
              item: "Lunch & coffee",
              amount: 650,
              rationale: "50 guests",
              priority: "essential",
            },
            {
              id: "bud-3",
              category: "AV",
              item: "Power strips & mics",
              amount: 200,
              rationale: "Lab setup",
              priority: "recommended",
            },
          ],
        }),
      })
      .mockResolvedValueOnce({
        text: JSON.stringify({
          checklist: [
            {
              id: "chk-1",
              phase: "pre-event",
              dueRelative: "T-7d",
              task: "Book Room 301",
              owner: "Ops",
              priority: "high",
              category: "Venue",
              completed: false,
              verificationNote: "Confirmed",
            },
            {
              id: "chk-2",
              phase: "pre-event",
              dueRelative: "T-3d",
              task: "Test Wi-Fi",
              owner: "Tech",
              priority: "high",
              category: "Tech",
              completed: false,
              verificationNote: "Speed ok",
            },
            {
              id: "chk-3",
              phase: "day-of",
              dueRelative: "T-1h",
              task: "Lay out power strips",
              owner: "Ops",
              priority: "high",
              category: "Setup",
              completed: false,
              verificationNote: "All seats powered",
            },
            {
              id: "chk-4",
              phase: "day-of",
              dueRelative: "T+0",
              task: "Check in guests",
              owner: "Reg",
              priority: "medium",
              category: "Entry",
              completed: false,
              verificationNote: "Roster complete",
            },
            {
              id: "chk-5",
              phase: "post-event",
              dueRelative: "T+1d",
              task: "Send feedback survey",
              owner: "Host",
              priority: "low",
              category: "Wrap-up",
              completed: false,
              verificationNote: "Survey sent",
            },
          ],
        }),
      });

    const completedSteps: string[] = [];
    const draft = await provider.executeWithWorkhorse({
      brief: sampleBrief,
      mastermindPlan,
      round: 1,
      onStepComplete: (step) => completedSteps.push(step.domain),
    });

    expect(draft.schedule).toHaveLength(3);
    expect(draft.budget.items).toHaveLength(3);
    expect(draft.checklist).toHaveLength(5);
    expect(completedSteps.sort()).toEqual(["budget", "checklist", "schedule"]);

    // 3. Devil's Advocate audit
    generateContentMock.mockResolvedValueOnce({
      text: JSON.stringify({
        verdict: "approved",
        confidenceScore: 92,
        summary: "Plan satisfies all constraints.",
        strengths: ["Budget reconciled"],
        issues: [],
      }),
    });

    const review = await provider.auditWithDevilsAdvocate({
      brief: sampleBrief,
      mastermindPlan,
      draft,
      round: 1,
      deterministicIssues: [],
    });
    expect(review.verdict).toBe("approved");
  });

  it("redacts API keys if Gemini throws an error containing a secret", async () => {
    const { GeminiAgentProvider } = await import("@/lib/ai/gemini-provider");
    const fakeKey = "AIzaSyD-SECRETKEY123456789012345";
    const provider = new GeminiAgentProvider(fakeKey);

    generateContentMock.mockRejectedValue(
      new Error(`Upstream error with key ${fakeKey}`)
    );

    await expect(provider.planWithMastermind(sampleBrief)).rejects.toThrow(
      "[REDACTED_API_KEY]"
    );
  });
});
