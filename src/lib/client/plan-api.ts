import {
  type EventBriefInput,
  type SavedEventPlan,
  type StreamAgentEvent,
} from "@/lib/schemas/event-plan";

const LOCAL_PLANS_KEY = "planarchy_saved_plans_v1";
const MAX_LOCAL_PLANS = 15;

export function readLocalPlans(): SavedEventPlan[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_PLANS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedEventPlan[]) : [];
  } catch {
    return [];
  }
}

export function writeLocalPlans(plans: SavedEventPlan[]): void {
  try {
    window.localStorage.setItem(
      LOCAL_PLANS_KEY,
      JSON.stringify(plans.slice(0, MAX_LOCAL_PLANS))
    );
  } catch {
    // Ignore storage quota or private-browsing errors
  }
}

export function applyChecklistToggle(
  plan: SavedEventPlan,
  itemId: string,
  completed: boolean
): SavedEventPlan {
  return {
    ...plan,
    finalDraft: {
      ...plan.finalDraft,
      checklist: plan.finalDraft.checklist.map((item) =>
        item.id === itemId ? { ...item, completed } : item
      ),
    },
  };
}

export async function toggleChecklistRemote(
  planId: string,
  itemId: string,
  completed: boolean
): Promise<void> {
  try {
    await fetch(`/api/plans/${planId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ itemId, completed }),
    });
  } catch {
    // Client state remains intact if server store is ephemeral
  }
}

export async function streamPlanRun(
  brief: EventBriefInput,
  options: {
    byokKey?: string;
    onEvent: (event: StreamAgentEvent) => void;
  }
): Promise<void> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (options.byokKey) {
    headers["x-gemini-api-key"] = options.byokKey;
  }

  const response = await fetch("/api/plan", {
    method: "POST",
    headers,
    body: JSON.stringify(brief),
  });

  if (!response.ok) {
    const errPayload = (await response.json().catch(() => null)) as {
      error?: string;
    } | null;
    throw new Error(errPayload?.error || `Request failed (${response.status})`);
  }

  if (!response.body) {
    throw new Error("Streaming response unavailable from server.");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const chunks = buffer.split("\n\n");
    buffer = chunks.pop() ?? "";

    for (const chunk of chunks) {
      const dataLine = chunk
        .split("\n")
        .find((line) => line.startsWith("data: "));
      if (!dataLine) continue;

      const event = JSON.parse(dataLine.slice(6)) as StreamAgentEvent;
      if (event.type === "error") {
        throw new Error(event.message);
      }
      options.onEvent(event);
    }
  }
}
