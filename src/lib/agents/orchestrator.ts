import crypto from "node:crypto";
import { DemoAgentProvider } from "@/lib/ai/demo-provider";
import { GeminiAgentProvider } from "@/lib/ai/gemini-provider";
import { type AgentProvider } from "@/lib/ai/provider";
import {
  type AgentLogEntry,
  type AgentRole,
  type AuditIssue,
  type EventBriefInput,
  type EventPlanDraft,
  formatCurrency,
  type PlanMetrics,
  type RevisionRound,
  type SavedEventPlan,
  type StreamAgentEvent,
} from "@/lib/schemas/event-plan";
import {
  computeBudgetSummary,
  mergeReviews,
  runDeterministicAudit,
  sortScheduleItems,
} from "@/lib/validators/deterministic";

const MAX_ROUNDS = 3;

export interface OrchestratorOptions {
  byokGeminiKey?: string;
  providerOverride?: AgentProvider;
  maxRounds?: number;
  onEvent?: (event: StreamAgentEvent) => void;
}

export function resolveAgentProvider(options?: {
  executionMode?: EventBriefInput["executionMode"];
  byokGeminiKey?: string;
}): AgentProvider {
  const mode = options?.executionMode ?? "auto";
  const effectiveKey =
    options?.byokGeminiKey?.trim() || process.env.GEMINI_API_KEY?.trim();

  if (mode === "demo") {
    return new DemoAgentProvider();
  }

  if (mode === "gemini") {
    if (!effectiveKey) {
      throw new Error(
        "Gemini mode was requested, but no GEMINI_API_KEY is configured on the server or provided in the request."
      );
    }
    return new GeminiAgentProvider(effectiveKey);
  }

  // "auto": use Gemini if a key is available, else fall back cleanly to Demo mode
  if (effectiveKey) {
    return new GeminiAgentProvider(effectiveKey);
  }
  return new DemoAgentProvider();
}

export async function runAgentTrio(
  brief: EventBriefInput,
  options?: OrchestratorOptions
): Promise<SavedEventPlan> {
  const startedAt = Date.now();
  const runId = `plan_${crypto.randomBytes(6).toString("hex")}`;
  const maxRounds = Math.max(1, Math.min(4, options?.maxRounds ?? MAX_ROUNDS));

  const provider =
    options?.providerOverride ??
    resolveAgentProvider({
      executionMode: brief.executionMode,
      byokGeminiKey: options?.byokGeminiKey,
    });

  const trace: AgentLogEntry[] = [];
  let logSeq = 1;

  const emit = (event: StreamAgentEvent) => {
    options?.onEvent?.(event);
  };

  const pushLog = (
    round: number,
    agent: AgentRole,
    action: string,
    detail: string,
    status: AgentLogEntry["status"]
  ) => {
    const entry: AgentLogEntry = {
      id: `log-${logSeq++}`,
      round,
      agent,
      action,
      detail,
      status,
      timestamp: new Date().toISOString(),
    };
    trace.push(entry);
    emit({ type: "agent_log", entry });
  };

  emit({
    type: "run_started",
    runId,
    mode: provider.mode,
    modelName: provider.modelName,
    timestamp: new Date().toISOString(),
  });

  // 1. MASTERMIND: Decompose & Assign
  pushLog(
    1,
    "mastermind",
    "Decomposing event brief",
    `Analyzing ${brief.eventType} for ${brief.guestCount} guests on ${brief.eventDate} with a ${formatCurrency(brief.budget, brief.currency)} budget ceiling.`,
    "working"
  );

  const mastermindPlan = await provider.planWithMastermind(brief);
  emit({ type: "mastermind_plan", plan: mastermindPlan });

  pushLog(
    1,
    "mastermind",
    `Assigned ${mastermindPlan.steps.length} execution steps to Workhorse`,
    mastermindPlan.steps.map((s) => `[${s.domain}] ${s.title}`).join(" • "),
    "info"
  );

  // 2. ITERATIVE EXECUTION & AUDIT LOOP
  const rounds: RevisionRound[] = [];
  let currentDraft: EventPlanDraft | undefined;
  let pendingIssues: AuditIssue[] = [];
  let totalIssuesCaught = 0;

  for (let round = 1; round <= maxRounds; round++) {
    pushLog(
      round,
      "workhorse",
      round === 1
        ? "Executing assigned steps"
        : `Fixing ${pendingIssues.length} flagged issue(s)`,
      round === 1
        ? "Drafting schedule, itemized budget split, and phase-gated checklist."
        : pendingIssues.map((i) => `${i.title}: ${i.requiredFix}`).join(" | "),
      "working"
    );

    const draft = await provider.executeWithWorkhorse({
      brief,
      mastermindPlan,
      round,
      previousDraft: currentDraft,
      reviewIssues: pendingIssues,
      onStepComplete: (step) => {
        pushLog(
          round,
          "workhorse",
          `Completed ${step.domain} step`,
          step.title,
          round === 1 ? "info" : "fixed"
        );
      },
    });

    // Normalize schedule sort order for consistent display
    const normalizedDraft: EventPlanDraft = {
      ...draft,
      schedule: sortScheduleItems(draft.schedule),
    };
    currentDraft = normalizedDraft;

    emit({ type: "workhorse_draft", round, draft: normalizedDraft });

    // Devil's Advocate + Deterministic Guardrails
    pushLog(
      round,
      "devils_advocate",
      "Auditing draft for math, clashes, and operational risks",
      "Running deterministic budget/overlap verification alongside adversarial risk review.",
      "working"
    );

    const deterministicIssues = runDeterministicAudit(normalizedDraft, brief);
    const aiReview = await provider.auditWithDevilsAdvocate({
      brief,
      mastermindPlan,
      draft: normalizedDraft,
      round,
      deterministicIssues,
    });
    const mergedReview = mergeReviews(aiReview, deterministicIssues);

    emit({
      type: "devils_advocate_review",
      round,
      review: mergedReview,
    });

    const resolvedFromPrevious =
      round > 1
        ? pendingIssues
            .filter(
              (prev) =>
                !mergedReview.issues.some((curr) => curr.title === prev.title)
            )
            .map((prev) => prev.title)
        : [];

    const roundBudget = computeBudgetSummary(normalizedDraft, brief.budget);
    rounds.push({
      round,
      draftSummary: {
        scheduleCount: normalizedDraft.schedule.length,
        totalAllocated: roundBudget.totalAllocated,
        checklistCount: normalizedDraft.checklist.length,
      },
      review: mergedReview,
      resolvedFromPrevious,
    });

    if (round === 1) {
      totalIssuesCaught += mergedReview.issues.length;
    }

    if (mergedReview.verdict === "approved") {
      pushLog(
        round,
        "devils_advocate",
        `Approved plan (Confidence ${mergedReview.confidenceScore}%)`,
        mergedReview.summary,
        "approved"
      );
      break;
    }

    const blockingIssues = mergedReview.issues.filter(
      (i) => i.severity === "critical" || i.severity === "major"
    );
    pendingIssues =
      blockingIssues.length > 0 ? blockingIssues : mergedReview.issues;

    pushLog(
      round,
      "devils_advocate",
      `Rejected Round ${round} — flagged ${mergedReview.issues.length} issue(s)`,
      mergedReview.issues
        .map((i) => `[${i.severity.toUpperCase()}] ${i.title}`)
        .join(" • "),
      "flagged"
    );

    if (round < maxRounds) {
      pushLog(
        round + 1,
        "mastermind",
        `Re-assigning ${pendingIssues.length} revision ticket(s) to Workhorse`,
        pendingIssues.map((i) => i.requiredFix).join(" • "),
        "info"
      );
    }
  }

  if (!currentDraft) {
    throw new Error("Orchestration failed to produce an event plan draft.");
  }

  const finalBudget = computeBudgetSummary(currentDraft, brief.budget);
  const lastRound = rounds[rounds.length - 1];
  const remainingUnresolved = lastRound
    ? lastRound.review.issues.filter(
        (i) => i.severity === "critical" || i.severity === "major"
      ).length
    : 0;
  const issuesCaughtTotal = Math.max(
    totalIssuesCaught,
    rounds.reduce((max, r) => Math.max(max, r.review.issues.length), 0)
  );

  const metrics: PlanMetrics = {
    totalAllocated: finalBudget.totalAllocated,
    remainingBudget: finalBudget.remainingBudget,
    utilizationPct: finalBudget.utilizationPct,
    scheduleCount: currentDraft.schedule.length,
    checklistCount: currentDraft.checklist.length,
    issuesCaught: issuesCaughtTotal,
    issuesResolved: Math.max(0, issuesCaughtTotal - remainingUnresolved),
    roundsCompleted: rounds.length,
    durationMs: Date.now() - startedAt,
  };

  const now = new Date().toISOString();
  const savedPlan: SavedEventPlan = {
    id: runId,
    createdAt: now,
    updatedAt: now,
    modeUsed: provider.mode,
    modelName: provider.modelName,
    brief,
    mastermindPlan,
    finalDraft: currentDraft,
    rounds,
    trace,
    metrics,
  };

  emit({ type: "plan_completed", plan: savedPlan });
  return savedPlan;
}
