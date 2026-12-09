import { NextRequest, NextResponse } from "next/server";
import { runAgentTrio } from "@/lib/agents/orchestrator";
import {
  EventBriefInputSchema,
  type StreamAgentEvent,
} from "@/lib/schemas/event-plan";
import {
  getClientKeyFromHeaders,
  planGenerationLimiter,
} from "@/lib/security/rate-limit";
import {
  extractByokGeminiKey,
  redactPotentialSecrets,
  sanitizeText,
} from "@/lib/security/sanitize";
import { planStore } from "@/lib/storage/plan-store";

export const maxDuration = 60;

function formatSseEvent(event: StreamAgentEvent): string {
  return `data: ${JSON.stringify(event)}\n\n`;
}

export async function POST(request: NextRequest) {
  const clientKey = getClientKeyFromHeaders(request.headers);
  const rateCheck = planGenerationLimiter.check(clientKey);

  if (!rateCheck.allowed) {
    return NextResponse.json(
      {
        error: "Rate limit exceeded. Please wait a minute before generating another plan.",
      },
      {
        status: 429,
        headers: {
          "Retry-After": String(
            Math.max(1, Math.ceil((rateCheck.resetAtMs - Date.now()) / 1000))
          ),
        },
      }
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  if (rawBody && typeof rawBody === "object") {
    const record = rawBody as Record<string, unknown>;
    for (const field of ["eventType", "eventTitle", "venueOrFormat", "notes"]) {
      if (typeof record[field] === "string") {
        record[field] = sanitizeText(record[field] as string);
      }
    }
  }

  const parsed = EventBriefInputSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Validation failed.",
        issues: parsed.error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        })),
      },
      { status: 400 }
    );
  }

  const byokGeminiKey = extractByokGeminiKey(
    request.headers.get("x-gemini-api-key")
  );
  const brief = parsed.data;

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: StreamAgentEvent) => {
        try {
          controller.enqueue(encoder.encode(formatSseEvent(event)));
        } catch {
          // Stream already closed by client
        }
      };

      try {
        const finalPlan = await runAgentTrio(brief, {
          byokGeminiKey,
          onEvent: (event) => {
            if (event.type !== "plan_completed") {
              send(event);
            }
          },
        });

        try {
          await planStore.savePlan(finalPlan);
        } catch {
          // Persistence failure should not block delivering the generated plan
        }

        send({ type: "plan_completed", plan: finalPlan });
      } catch (err) {
        const message =
          err instanceof Error
            ? redactPotentialSecrets(err.message)
            : "Unexpected error during planning.";
        send({ type: "error", message });
      } finally {
        try {
          controller.close();
        } catch {
          // Already closed
        }
      }
    },
  });

  return new Response(stream, {
    status: 200,
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
