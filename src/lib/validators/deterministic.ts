import {
  type AuditIssue,
  type DevilsAdvocateReview,
  type EventBriefInput,
  type EventPlanDraft,
  formatCurrency,
  type ScheduleItem,
  timeToMinutes,
} from "@/lib/schemas/event-plan";

export interface BudgetSummary {
  itemsTotal: number;
  contingencyReserve: number;
  totalAllocated: number;
  remainingBudget: number;
  utilizationPct: number;
  isOverBudget: boolean;
}

export function computeBudgetSummary(
  draft: EventPlanDraft,
  totalBudget: number
): BudgetSummary {
  const itemsTotal = draft.budget.items.reduce(
    (sum, item) => sum + Number(item.amount || 0),
    0
  );
  const contingencyReserve = Number(draft.budget.contingencyReserve || 0);
  const totalAllocated = Math.round((itemsTotal + contingencyReserve) * 100) / 100;
  const remainingBudget = Math.round((totalBudget - totalAllocated) * 100) / 100;
  const utilizationPct =
    totalBudget > 0 ? Math.round((totalAllocated / totalBudget) * 1000) / 10 : 0;

  return {
    itemsTotal: Math.round(itemsTotal * 100) / 100,
    contingencyReserve: Math.round(contingencyReserve * 100) / 100,
    totalAllocated,
    remainingBudget,
    utilizationPct,
    isOverBudget: totalAllocated > totalBudget + 0.01,
  };
}

export function sortScheduleItems(items: ScheduleItem[]): ScheduleItem[] {
  return [...items].sort((a, b) => {
    const diff = timeToMinutes(a.startTime) - timeToMinutes(b.startTime);
    if (diff !== 0) return diff;
    return timeToMinutes(a.endTime) - timeToMinutes(b.endTime);
  });
}

export function runDeterministicAudit(
  draft: EventPlanDraft,
  brief: EventBriefInput
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  let issueIndex = 1;
  const nextId = () => `det-${issueIndex++}`;

  // 1. Budget reconciliation
  const budgetSummary = computeBudgetSummary(draft, brief.budget);
  if (budgetSummary.isOverBudget) {
    const overage = budgetSummary.totalAllocated - brief.budget;
    issues.push({
      id: nextId(),
      severity: "critical",
      domain: "budget",
      title: "Budget ceiling exceeded",
      description: `Allocated budget (${formatCurrency(budgetSummary.totalAllocated, brief.currency)}) exceeds the target budget (${formatCurrency(brief.budget, brief.currency)}) by ${formatCurrency(overage, brief.currency)}.`,
      affectedIds: draft.budget.items.map((i) => i.id),
      requiredFix: `Reduce non-essential line items or rebalance allocations so items + contingency reserve total at most ${formatCurrency(brief.budget, brief.currency)}.`,
      source: "deterministic",
    });
  }

  if (budgetSummary.contingencyReserve < brief.budget * 0.05) {
    issues.push({
      id: nextId(),
      severity: "major",
      domain: "budget",
      title: "Insufficient contingency reserve",
      description: `Contingency reserve (${formatCurrency(budgetSummary.contingencyReserve, brief.currency)}) is below the 5% safety floor (${formatCurrency(brief.budget * 0.05, brief.currency)}).`,
      affectedIds: ["contingency"],
      requiredFix: `Allocate at least 5%–10% (${formatCurrency(Math.ceil(brief.budget * 0.07), brief.currency)}) to contingencyReserve while keeping total spend within ${formatCurrency(brief.budget, brief.currency)}.`,
      source: "deterministic",
    });
  }

  if (budgetSummary.utilizationPct < 70) {
    issues.push({
      id: nextId(),
      severity: "minor",
      domain: "budget",
      title: "Significant unallocated budget",
      description: `Only ${budgetSummary.utilizationPct}% of the available budget is allocated, leaving ${formatCurrency(budgetSummary.remainingBudget, brief.currency)} unplanned.`,
      affectedIds: [],
      requiredFix: `Allocate remaining funds meaningfully across guest experience, contingencies, or explicitly designate savings.`,
      source: "deterministic",
    });
  }

  // 2. Schedule validation: invalid bounds, overlaps, missing buffers
  const briefStart = timeToMinutes(brief.startTime);
  const briefEnd = timeToMinutes(brief.endTime);
  const sorted = sortScheduleItems(draft.schedule);

  for (const item of sorted) {
    const start = timeToMinutes(item.startTime);
    const end = timeToMinutes(item.endTime);

    if (start < 0 || end < 0 || end <= start) {
      issues.push({
        id: nextId(),
        severity: "critical",
        domain: "schedule",
        title: `Invalid time range on "${item.title}"`,
        description: `Schedule item "${item.title}" has start=${item.startTime} and end=${item.endTime}, which is not a positive interval.`,
        affectedIds: [item.id],
        requiredFix: `Set endTime strictly after startTime in valid HH:MM 24-hour format.`,
        source: "deterministic",
      });
    }

    if (item.category !== "setup" && item.category !== "teardown") {
      if (start < briefStart - 30 || end > briefEnd + 30) {
        issues.push({
          id: nextId(),
          severity: "major",
          domain: "schedule",
          title: `Session "${item.title}" outside event window`,
          description: `"${item.title}" (${item.startTime}–${item.endTime}) falls outside the stated event window (${brief.startTime}–${brief.endTime}).`,
          affectedIds: [item.id],
          requiredFix: `Adjust "${item.title}" to fit within ${brief.startTime}–${brief.endTime} (setup/teardown may precede or follow).`,
          source: "deterministic",
        });
      }
    }
  }

  for (let i = 0; i < sorted.length; i++) {
    const a = sorted[i];
    const aStart = timeToMinutes(a.startTime);
    const aEnd = timeToMinutes(a.endTime);
    if (aStart < 0 || aEnd <= aStart) continue;

    for (let j = i + 1; j < sorted.length; j++) {
      const b = sorted[j];
      const bStart = timeToMinutes(b.startTime);
      const bEnd = timeToMinutes(b.endTime);
      if (bStart < 0 || bEnd <= bStart) continue;

      if (bStart >= aEnd) break;

      const sameLocation =
        a.location.trim().toLowerCase() === b.location.trim().toLowerCase();
      const sameOwner =
        a.owner.trim().toLowerCase() === b.owner.trim().toLowerCase();
      const involvesMain = a.category === "main" && b.category === "main";

      if (sameLocation || sameOwner || involvesMain) {
        issues.push({
          id: nextId(),
          severity: "critical",
          domain: "schedule",
          title: `Schedule clash: "${a.title}" overlaps "${b.title}"`,
          description: `"${a.title}" (${a.startTime}–${a.endTime}, ${a.location}, ${a.owner}) overlaps "${b.title}" (${b.startTime}–${b.endTime}, ${b.location}, ${b.owner}).`,
          affectedIds: [a.id, b.id],
          requiredFix: `Stagger "${a.title}" and "${b.title}" with at least a 10–15 minute transition buffer or assign distinct rooms and owners if parallel tracks are intended.`,
          source: "deterministic",
        });
      }
    }
  }

  const hasSetup = sorted.some((s) => s.category === "setup");
  const hasTeardown = sorted.some((s) => s.category === "teardown");
  if (!hasSetup || !hasTeardown) {
    issues.push({
      id: nextId(),
      severity: "major",
      domain: "schedule",
      title: "Missing setup or teardown buffer block",
      description: `The schedule lacks ${!hasSetup ? "a pre-event setup block" : ""}${!hasSetup && !hasTeardown ? " and " : ""}${!hasTeardown ? "a post-event teardown/wrap-up block" : ""}.`,
      affectedIds: [],
      requiredFix: `Add explicit ${!hasSetup ? "setup" : ""}${!hasSetup && !hasTeardown ? " and " : ""}${!hasTeardown ? "teardown" : ""} blocks to prevent day-of rush and venue overtime.`,
      source: "deterministic",
    });
  }

  // 3. Checklist phase coverage & guest-scale sanity check
  const phases = new Set(draft.checklist.map((c) => c.phase));
  const missingPhases = (["pre-event", "day-of", "post-event"] as const).filter(
    (p) => !phases.has(p)
  );
  if (missingPhases.length > 0) {
    issues.push({
      id: nextId(),
      severity: "major",
      domain: "checklist",
      title: `Checklist missing ${missingPhases.join(", ")} phase(s)`,
      description: `A complete event checklist must cover pre-event preparation, day-of execution, and post-event wrap-up. Missing: ${missingPhases.join(", ")}.`,
      affectedIds: [],
      requiredFix: `Add concrete tasks for ${missingPhases.join(", ")} with owners and verification notes.`,
      source: "deterministic",
    });
  }

  if (brief.guestCount >= 100) {
    const combinedText = [
      ...draft.checklist.map((c) => `${c.task} ${c.category}`),
      ...draft.budget.items.map((b) => `${b.item} ${b.category}`),
    ]
      .join(" ")
      .toLowerCase();

    if (!/(check-in|registration|badge|ticket|entry|security|crowd|usher|volunteer)/.test(combinedText)) {
      issues.push({
        id: nextId(),
        severity: "major",
        domain: "cross-domain",
        title: `Missing crowd/check-in logistics for ${brief.guestCount} guests`,
        description: `With ${brief.guestCount} guests, dedicated check-in, queue management, and crowd/safety coverage are essential to avoid bottlenecks.`,
        affectedIds: [],
        requiredFix: `Add a guest check-in/registration and crowd coordination task (and staffing/signage line item if applicable).`,
        source: "deterministic",
      });
    }
  }

  return issues;
}

export function mergeReviews(
  aiReview: DevilsAdvocateReview,
  deterministicIssues: AuditIssue[]
): DevilsAdvocateReview {
  const mergedIssues: AuditIssue[] = [
    ...deterministicIssues,
    ...aiReview.issues.map((issue) => ({ ...issue, source: "ai" as const })),
  ];

  const hasBlocking = mergedIssues.some(
    (issue) => issue.severity === "critical" || issue.severity === "major"
  );

  const penalty = mergedIssues.reduce((acc, issue) => {
    if (issue.severity === "critical") return acc + 25;
    if (issue.severity === "major") return acc + 12;
    return acc + 4;
  }, 0);

  const adjustedScore = Math.max(
    10,
    Math.min(100, Math.min(aiReview.confidenceScore, 100 - penalty))
  );

  return {
    verdict: hasBlocking ? "needs_revision" : "approved",
    confidenceScore: hasBlocking ? Math.min(adjustedScore, 74) : Math.max(adjustedScore, 80),
    summary:
      hasBlocking && aiReview.verdict === "approved"
        ? `Deterministic audit flagged ${deterministicIssues.length} blocking issue(s) requiring Workhorse fixes before sign-off.`
        : aiReview.summary,
    strengths: aiReview.strengths,
    issues: mergedIssues,
  };
}
