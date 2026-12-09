import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import {
  type AgentProvider,
  type StepCompletionCallback,
} from "@/lib/ai/provider";
import {
  type AuditIssue,
  BudgetItemSchema,
  ChecklistItemSchema,
  type DevilsAdvocateReview,
  DevilsAdvocateReviewSchema,
  type EventBriefInput,
  type EventPlanDraft,
  EventPlanDraftSchema,
  formatCurrency,
  type MastermindPlan,
  MastermindPlanSchema,
  ScheduleItemSchema,
} from "@/lib/schemas/event-plan";
import {
  extractJsonString,
  redactPotentialSecrets,
} from "@/lib/security/sanitize";

const DEFAULT_GEMINI_MODEL = "gemini-2.5-flash";
const REQUEST_TIMEOUT_MS = 35_000;

const ScheduleStepOutputSchema = z.object({
  schedule: z.array(ScheduleItemSchema).min(3).max(30),
});

const BudgetStepOutputSchema = z.object({
  contingencyReserve: z.number().finite().nonnegative(),
  items: z.array(BudgetItemSchema).min(3).max(25),
});

const ChecklistStepOutputSchema = z.object({
  checklist: z.array(ChecklistItemSchema).min(5).max(35),
});

function toGeminiJsonSchema(schema: z.ZodType): Record<string, unknown> {
  const raw = z.toJSONSchema(schema) as Record<string, unknown>;
  const cleaned = { ...raw };
  delete cleaned.$schema;
  return cleaned;
}

async function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new Error(`${label} timed out after ${ms}ms`)),
          ms
        );
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export class GeminiAgentProvider implements AgentProvider {
  readonly mode = "gemini" as const;
  readonly modelName: string;
  private readonly client: GoogleGenAI;

  constructor(apiKey: string, modelName?: string) {
    this.modelName =
      modelName?.trim() ||
      process.env.GEMINI_MODEL?.trim() ||
      DEFAULT_GEMINI_MODEL;
    this.client = new GoogleGenAI({ apiKey });
  }

  private async generateStructured<T>(params: {
    systemInstruction: string;
    prompt: string;
    schema: z.ZodType<T>;
    temperature?: number;
    label: string;
  }): Promise<T> {
    const responseJsonSchema = toGeminiJsonSchema(params.schema);

    let lastError: unknown;
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const promptText =
          attempt === 1
            ? params.prompt
            : `${params.prompt}\n\nIMPORTANT: Your previous response failed schema validation (${String(lastError)}). Return ONLY valid JSON matching the schema strictly.`;

        const response = await withTimeout(
          this.client.models.generateContent({
            model: this.modelName,
            contents: promptText,
            config: {
              systemInstruction: params.systemInstruction,
              responseMimeType: "application/json",
              responseJsonSchema,
              temperature: params.temperature ?? 0.35,
            },
          }),
          REQUEST_TIMEOUT_MS,
          params.label
        );

        const rawText = response.text ?? "";
        const jsonText = extractJsonString(rawText);
        const parsed = JSON.parse(jsonText);
        return params.schema.parse(parsed);
      } catch (err) {
        lastError = err;
      }
    }

    const msg =
      lastError instanceof Error ? lastError.message : "Unknown Gemini error";
    throw new Error(redactPotentialSecrets(`${params.label} failed: ${msg}`));
  }

  async planWithMastermind(brief: EventBriefInput): Promise<MastermindPlan> {
    return this.generateStructured({
      label: "Mastermind planning",
      schema: MastermindPlanSchema,
      temperature: 0.3,
      systemInstruction:
        "You are Mastermind, the lead event strategist in a 3-agent team (Mastermind, Workhorse, Devil's Advocate). Break the event planning request into clear, concrete execution steps assigned to Workhorse across exactly three domains: schedule, budget, and checklist.",
      prompt: [
        "Analyze this event brief and create an actionable decomposition:",
        `- Event Type: ${brief.eventType}`,
        `- Requested Title: ${brief.eventTitle || "(create a fitting title)"}`,
        `- Date: ${brief.eventDate}`,
        `- Time Window: ${brief.startTime} to ${brief.endTime} (24-hour)`,
        `- Total Budget: ${formatCurrency(brief.budget, brief.currency)} (${brief.budget} ${brief.currency})`,
        `- Guest Count: ${brief.guestCount}`,
        `- Venue / Format: ${brief.venueOrFormat || "Best fit for event type & guest count"}`,
        `- Notes / Constraints: ${brief.notes || "None provided"}`,
        "",
        "Include at least one step for each domain ('schedule', 'budget', 'checklist') with assignedTo: 'workhorse'.",
      ].join("\n"),
    });
  }

  async executeWithWorkhorse(params: {
    brief: EventBriefInput;
    mastermindPlan: MastermindPlan;
    round: number;
    previousDraft?: EventPlanDraft;
    reviewIssues?: AuditIssue[];
    onStepComplete?: StepCompletionCallback;
  }): Promise<EventPlanDraft> {
    const {
      brief,
      mastermindPlan,
      round,
      previousDraft,
      reviewIssues,
      onStepComplete,
    } = params;

    if (round === 1 || !previousDraft) {
      const scheduleStep =
        mastermindPlan.steps.find((s) => s.domain === "schedule") ??
        mastermindPlan.steps[0];
      const budgetStep =
        mastermindPlan.steps.find((s) => s.domain === "budget") ??
        mastermindPlan.steps[1] ??
        mastermindPlan.steps[0];
      const checklistStep =
        mastermindPlan.steps.find((s) => s.domain === "checklist") ??
        mastermindPlan.steps[2] ??
        mastermindPlan.steps[0];

      const briefSummary = [
        `Event: ${mastermindPlan.eventTitle} (${brief.eventType})`,
        `Date: ${brief.eventDate}, Window: ${brief.startTime}–${brief.endTime}`,
        `Guests: ${brief.guestCount}`,
        `Budget Ceiling: ${brief.budget} ${brief.currency} (${formatCurrency(brief.budget, brief.currency)})`,
        `Venue/Format: ${brief.venueOrFormat || "Appropriate venue"}`,
        `Constraints: ${mastermindPlan.keyConstraints.join(" | ")}`,
        brief.notes ? `Special Notes: ${brief.notes}` : "",
      ]
        .filter(Boolean)
        .join("\n");

      const [scheduleRes, budgetRes, checklistRes] = await Promise.all([
        this.generateStructured({
          label: "Workhorse schedule step",
          schema: ScheduleStepOutputSchema,
          temperature: 0.3,
          systemInstruction:
            "You are Workhorse, an operational event executor. Build a realistic, non-overlapping 24-hour HH:MM schedule including setup before startTime, transition buffers, main programming, breaks, and teardown after endTime.",
          prompt: `${briefSummary}\n\nAssigned Step: ${scheduleStep.title}\nInstructions: ${scheduleStep.instructions}\nTarget Criteria: ${scheduleStep.targetCriteria}\n\nUse unique IDs like 'sch-1', 'sch-2', etc. Ensure endTime > startTime for every block.`,
        }).then((res) => {
          onStepComplete?.({
            stepId: scheduleStep.id,
            domain: "schedule",
            title: scheduleStep.title,
          });
          return res;
        }),

        this.generateStructured({
          label: "Workhorse budget step",
          schema: BudgetStepOutputSchema,
          temperature: 0.25,
          systemInstruction:
            "You are Workhorse, a financial event executor. Produce an itemized budget split in the exact numeric currency units where sum(items.amount) + contingencyReserve <= totalBudget, with contingencyReserve >= 5% of totalBudget.",
          prompt: `${briefSummary}\n\nAssigned Step: ${budgetStep.title}\nInstructions: ${budgetStep.instructions}\nTarget Criteria: ${budgetStep.targetCriteria}\n\nUse unique IDs like 'bud-1', 'bud-2', etc. Amounts must be numeric in ${brief.currency} summing <= ${brief.budget}.`,
        }).then((res) => {
          onStepComplete?.({
            stepId: budgetStep.id,
            domain: "budget",
            title: budgetStep.title,
          });
          return res;
        }),

        this.generateStructured({
          label: "Workhorse checklist step",
          schema: ChecklistStepOutputSchema,
          temperature: 0.35,
          systemInstruction:
            "You are Workhorse, a logistics checklist builder. Cover all three phases ('pre-event', 'day-of', 'post-event') with concrete owners, dueRelative strings (e.g., 'T-14 days', 'T-30 mins', 'T+1 day'), and verificationNote.",
          prompt: `${briefSummary}\n\nAssigned Step: ${checklistStep.title}\nInstructions: ${checklistStep.instructions}\nTarget Criteria: ${checklistStep.targetCriteria}\n\nSet completed=false on all items. Use unique IDs like 'chk-1', 'chk-2', etc.`,
        }).then((res) => {
          onStepComplete?.({
            stepId: checklistStep.id,
            domain: "checklist",
            title: checklistStep.title,
          });
          return res;
        }),
      ]);

      return {
        schedule: scheduleRes.schedule,
        budget: {
          contingencyReserve: budgetRes.contingencyReserve,
          items: budgetRes.items,
        },
        checklist: checklistRes.checklist,
      };
    }

    // Revision round: patch the draft directly against Devil's Advocate issues
    const revised = await this.generateStructured({
      label: `Workhorse revision round ${round}`,
      schema: EventPlanDraftSchema,
      temperature: 0.2,
      systemInstruction:
        "You are Workhorse fixing an event plan rejected by Devil's Advocate. Fix EVERY flagged issue completely while preserving valid parts of the plan. Keep sum(budget.items.amount) + budget.contingencyReserve <= totalBudget and keep schedule intervals strictly non-overlapping.",
      prompt: [
        `Event: ${mastermindPlan.eventTitle} (${brief.eventType})`,
        `Date: ${brief.eventDate}, Window: ${brief.startTime}–${brief.endTime}`,
        `Guests: ${brief.guestCount}`,
        `Strict Budget Ceiling: ${brief.budget} ${brief.currency}`,
        "",
        "Issues Flagged by Devil's Advocate that MUST be fixed:",
        JSON.stringify(reviewIssues ?? [], null, 2),
        "",
        "Previous Draft to Repair:",
        JSON.stringify(previousDraft, null, 2),
      ].join("\n"),
    });

    for (const step of mastermindPlan.steps) {
      onStepComplete?.({
        stepId: step.id,
        domain: step.domain,
        title: `Revised: ${step.title}`,
      });
    }

    return revised;
  }

  async auditWithDevilsAdvocate(params: {
    brief: EventBriefInput;
    mastermindPlan: MastermindPlan;
    draft: EventPlanDraft;
    round: number;
    deterministicIssues: AuditIssue[];
  }): Promise<DevilsAdvocateReview> {
    const { brief, mastermindPlan, draft, round, deterministicIssues } = params;

    return this.generateStructured({
      label: `Devil's Advocate audit round ${round}`,
      schema: DevilsAdvocateReviewSchema,
      temperature: 0.25,
      systemInstruction:
        "You are Devil's Advocate, an adversarial event risk auditor. Actively hunt for hidden flaws: unrealistic timings, vendor/speaker bottlenecks, missing dietary/safety/weather/AV contingencies, guest-count mismatches, or forgotten logistics. Set verdict='needs_revision' if any critical or major operational flaw remains; otherwise set verdict='approved'. Do not duplicate deterministic issues already listed unless adding deeper operational context.",
      prompt: [
        `Round: ${round}`,
        `Event Brief: ${brief.eventType} on ${brief.eventDate} (${brief.startTime}–${brief.endTime}), ${brief.guestCount} guests, budget ${brief.budget} ${brief.currency}, venue: ${brief.venueOrFormat || "unspecified"}, notes: ${brief.notes || "none"}`,
        `Mastermind Constraints: ${mastermindPlan.keyConstraints.join("; ")}`,
        "",
        "Deterministic Checks Already Flagged (will be merged automatically):",
        JSON.stringify(deterministicIssues, null, 2),
        "",
        "Workhorse Draft Under Audit:",
        JSON.stringify(draft, null, 2),
      ].join("\n"),
    });
  }
}
