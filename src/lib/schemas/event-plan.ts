import { z } from "zod";

export const CURRENCIES = ["USD", "INR", "EUR", "GBP"] as const;
export type CurrencyCode = (typeof CURRENCIES)[number];

export const CURRENCY_META: Record<
  CurrencyCode,
  { symbol: string; locale: string; label: string }
> = {
  USD: { symbol: "$", locale: "en-US", label: "USD ($)" },
  INR: { symbol: "₹", locale: "en-IN", label: "INR (₹)" },
  EUR: { symbol: "€", locale: "de-DE", label: "EUR (€)" },
  GBP: { symbol: "£", locale: "en-GB", label: "GBP (£)" },
};

export function formatCurrency(amount: number, currency: CurrencyCode): string {
  const meta = CURRENCY_META[currency];
  return new Intl.NumberFormat(meta.locale, {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
}

const TIME_24H_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;
const DATE_ISO_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export function isValidIsoDate(value: string): boolean {
  if (!DATE_ISO_REGEX.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function timeToMinutes(hhmm: string): number {
  const match = TIME_24H_REGEX.exec(hhmm);
  if (!match) return -1;
  return Number(match[1]) * 60 + Number(match[2]);
}

export const EventBriefInputSchema = z
  .object({
    eventType: z
      .string()
      .trim()
      .min(2, "Event type must be at least 2 characters.")
      .max(80, "Event type must be 80 characters or fewer."),
    eventTitle: z
      .string()
      .trim()
      .max(100, "Event title must be 100 characters or fewer.")
      .optional()
      .default(""),
    eventDate: z
      .string()
      .trim()
      .refine(isValidIsoDate, "Please provide a valid date (YYYY-MM-DD)."),
    startTime: z
      .string()
      .trim()
      .regex(TIME_24H_REGEX, "Start time must be in HH:MM 24-hour format.")
      .default("09:00"),
    endTime: z
      .string()
      .trim()
      .regex(TIME_24H_REGEX, "End time must be in HH:MM 24-hour format.")
      .default("18:00"),
    budget: z.coerce
      .number()
      .finite("Budget must be a finite number.")
      .min(10, "Budget must be at least 10.")
      .max(100_000_000, "Budget cannot exceed 100,000,000."),
    currency: z.enum(CURRENCIES).default("USD"),
    guestCount: z.coerce
      .number()
      .int("Guest count must be a whole number.")
      .min(2, "Guest count must be at least 2.")
      .max(50_000, "Guest count cannot exceed 50,000."),
    venueOrFormat: z
      .string()
      .trim()
      .max(120, "Venue or format must be 120 characters or fewer.")
      .optional()
      .default(""),
    notes: z
      .string()
      .trim()
      .max(600, "Notes must be 600 characters or fewer.")
      .optional()
      .default(""),
    executionMode: z.enum(["auto", "gemini", "demo"]).default("auto"),
  })
  .refine(
    (data) => timeToMinutes(data.endTime) > timeToMinutes(data.startTime),
    {
      message: "End time must be later than start time.",
      path: ["endTime"],
    }
  );

export type EventBriefInput = z.infer<typeof EventBriefInputSchema>;

export const MastermindStepSchema = z.object({
  id: z.string().min(1).max(40),
  domain: z.enum(["schedule", "budget", "checklist"]),
  title: z.string().min(3).max(120),
  instructions: z.string().min(5).max(500),
  targetCriteria: z.string().min(3).max(300),
  assignedTo: z.literal("workhorse").default("workhorse"),
});

export const MastermindPlanSchema = z.object({
  eventTitle: z.string().min(3).max(120),
  strategySummary: z.string().min(10).max(800),
  keyConstraints: z.array(z.string().min(3).max(200)).min(2).max(8),
  steps: z.array(MastermindStepSchema).min(3).max(6),
});

export type MastermindStep = z.infer<typeof MastermindStepSchema>;
export type MastermindPlan = z.infer<typeof MastermindPlanSchema>;

export const ScheduleItemSchema = z.object({
  id: z.string().min(1).max(40),
  startTime: z.string().regex(TIME_24H_REGEX, "Invalid HH:MM time"),
  endTime: z.string().regex(TIME_24H_REGEX, "Invalid HH:MM time"),
  title: z.string().min(2).max(120),
  description: z.string().min(3).max(400),
  location: z.string().min(2).max(100),
  owner: z.string().min(2).max(80),
  category: z.enum(["setup", "main", "break", "transition", "teardown"]),
});

export const BudgetItemSchema = z.object({
  id: z.string().min(1).max(40),
  category: z.string().min(2).max(80),
  item: z.string().min(2).max(140),
  amount: z.number().finite().nonnegative(),
  rationale: z.string().min(3).max(300),
  priority: z.enum(["essential", "recommended", "optional"]),
});

export const ChecklistItemSchema = z.object({
  id: z.string().min(1).max(40),
  phase: z.enum(["pre-event", "day-of", "post-event"]),
  dueRelative: z.string().min(2).max(60),
  task: z.string().min(3).max(220),
  owner: z.string().min(2).max(80),
  priority: z.enum(["high", "medium", "low"]),
  category: z.string().min(2).max(60),
  completed: z.boolean().default(false),
  verificationNote: z.string().min(2).max(200),
});

export const EventPlanDraftSchema = z.object({
  schedule: z.array(ScheduleItemSchema).min(3).max(30),
  budget: z.object({
    contingencyReserve: z.number().finite().nonnegative(),
    items: z.array(BudgetItemSchema).min(3).max(25),
  }),
  checklist: z.array(ChecklistItemSchema).min(5).max(35),
});

export type ScheduleItem = z.infer<typeof ScheduleItemSchema>;
export type BudgetItem = z.infer<typeof BudgetItemSchema>;
export type ChecklistItem = z.infer<typeof ChecklistItemSchema>;
export type EventPlanDraft = z.infer<typeof EventPlanDraftSchema>;

export const AuditIssueSchema = z.object({
  id: z.string().min(1).max(40),
  severity: z.enum(["critical", "major", "minor"]),
  domain: z.enum(["schedule", "budget", "checklist", "cross-domain"]),
  title: z.string().min(3).max(140),
  description: z.string().min(5).max(500),
  affectedIds: z.array(z.string()).default([]),
  requiredFix: z.string().min(5).max(400),
  source: z.enum(["deterministic", "ai"]).default("ai"),
});

export const DevilsAdvocateReviewSchema = z.object({
  verdict: z.enum(["approved", "needs_revision"]),
  confidenceScore: z.number().min(0).max(100),
  summary: z.string().min(5).max(600),
  strengths: z.array(z.string().min(3).max(240)).max(6).default([]),
  issues: z.array(AuditIssueSchema).max(15).default([]),
});

export type AuditIssue = z.infer<typeof AuditIssueSchema>;
export type DevilsAdvocateReview = z.infer<typeof DevilsAdvocateReviewSchema>;

export type AgentRole = "mastermind" | "workhorse" | "devils_advocate" | "system";

export interface AgentLogEntry {
  id: string;
  round: number;
  agent: AgentRole;
  action: string;
  detail: string;
  status: "info" | "working" | "flagged" | "fixed" | "approved";
  timestamp: string;
}

export interface RevisionRound {
  round: number;
  draftSummary: {
    scheduleCount: number;
    totalAllocated: number;
    checklistCount: number;
  };
  review: DevilsAdvocateReview;
  resolvedFromPrevious: string[];
}

export interface PlanMetrics {
  totalAllocated: number;
  remainingBudget: number;
  utilizationPct: number;
  scheduleCount: number;
  checklistCount: number;
  issuesCaught: number;
  issuesResolved: number;
  roundsCompleted: number;
  durationMs: number;
}

export interface SavedEventPlan {
  id: string;
  createdAt: string;
  updatedAt: string;
  modeUsed: "gemini" | "demo";
  modelName: string;
  brief: EventBriefInput;
  mastermindPlan: MastermindPlan;
  finalDraft: EventPlanDraft;
  rounds: RevisionRound[];
  trace: AgentLogEntry[];
  metrics: PlanMetrics;
}

export type StreamAgentEvent =
  | {
      type: "run_started";
      runId: string;
      mode: "gemini" | "demo";
      modelName: string;
      timestamp: string;
    }
  | {
      type: "agent_log";
      entry: AgentLogEntry;
    }
  | {
      type: "mastermind_plan";
      plan: MastermindPlan;
    }
  | {
      type: "workhorse_draft";
      round: number;
      draft: EventPlanDraft;
    }
  | {
      type: "devils_advocate_review";
      round: number;
      review: DevilsAdvocateReview;
    }
  | {
      type: "plan_completed";
      plan: SavedEventPlan;
    }
  | {
      type: "error";
      message: string;
    };
