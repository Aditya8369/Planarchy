import {
  formatCurrency,
  type SavedEventPlan,
} from "@/lib/schemas/event-plan";
import { computeBudgetSummary, sortScheduleItems } from "@/lib/validators/deterministic";

function escapeCsvCell(value: string | number | boolean): string {
  const str = String(value);
  // Mitigate CSV formula injection in Excel/Sheets
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function exportPlanAsMarkdown(plan: SavedEventPlan): string {
  const { brief, mastermindPlan, finalDraft, metrics } = plan;
  const currency = brief.currency;
  const budgetSummary = computeBudgetSummary(finalDraft, brief.budget);
  const schedule = sortScheduleItems(finalDraft.schedule);

  const lines: string[] = [
    `# ${mastermindPlan.eventTitle}`,
    "",
    `- **Event Type:** ${brief.eventType}`,
    `- **Date:** ${brief.eventDate} (${brief.startTime}–${brief.endTime})`,
    `- **Guests:** ${brief.guestCount}`,
    `- **Total Budget:** ${formatCurrency(brief.budget, currency)}`,
    `- **Allocated:** ${formatCurrency(budgetSummary.totalAllocated, currency)} (${budgetSummary.utilizationPct}%)`,
    `- **Agent Mode:** ${plan.modeUsed.toUpperCase()} (${plan.modelName})`,
    `- **Audit Summary:** ${metrics.roundsCompleted} round(s), ${metrics.issuesCaught} risk(s) flagged, ${metrics.issuesResolved} resolved`,
    "",
    "## Strategy (Mastermind)",
    mastermindPlan.strategySummary,
    "",
    "## Schedule",
    "",
    "| Time | Activity | Location | Owner | Category |",
    "| --- | --- | --- | --- | --- |",
    ...schedule.map(
      (s) =>
        `| ${s.startTime}–${s.endTime} | **${s.title}** — ${s.description} | ${s.location} | ${s.owner} | ${s.category} |`
    ),
    "",
    "## Budget Split",
    "",
    "| Category | Item | Amount | Priority | Rationale |",
    "| --- | --- | --- | --- | --- |",
    ...finalDraft.budget.items.map(
      (b) =>
        `| ${b.category} | ${b.item} | ${formatCurrency(b.amount, currency)} | ${b.priority} | ${b.rationale} |`
    ),
    `| Reserve | Contingency Reserve | ${formatCurrency(finalDraft.budget.contingencyReserve, currency)} | essential | Unplanned buffer |`,
    "",
    `**Total Allocated:** ${formatCurrency(budgetSummary.totalAllocated, currency)} / ${formatCurrency(brief.budget, currency)}`,
    "",
    "## Action Checklist",
    "",
    ...finalDraft.checklist.map(
      (c) =>
        `- [${c.completed ? "x" : " "}] **[${c.phase.toUpperCase()} | ${c.dueRelative}]** ${c.task} _(${c.owner}, ${c.priority} priority)_ — ${c.verificationNote}`
    ),
    "",
  ];

  return lines.join("\n");
}

export function exportBudgetAndChecklistCsv(plan: SavedEventPlan): string {
  const rows: string[] = [
    ["Section", "Phase/Category", "Title", "Amount/Due", "Owner/Priority", "Status/Rationale"].map(
      escapeCsvCell
    ).join(","),
  ];

  for (const item of plan.finalDraft.budget.items) {
    rows.push(
      [
        "Budget",
        item.category,
        item.item,
        item.amount,
        item.priority,
        item.rationale,
      ]
        .map(escapeCsvCell)
        .join(",")
    );
  }

  rows.push(
    [
      "Budget",
      "Contingency",
      "Contingency Reserve",
      plan.finalDraft.budget.contingencyReserve,
      "essential",
      "Safety buffer for unforeseen costs",
    ]
      .map(escapeCsvCell)
      .join(",")
  );

  for (const task of plan.finalDraft.checklist) {
    rows.push(
      [
        "Checklist",
        `${task.phase} (${task.category})`,
        task.task,
        task.dueRelative,
        `${task.owner} [${task.priority}]`,
        task.completed ? "Completed" : "Pending",
      ]
        .map(escapeCsvCell)
        .join(",")
    );
  }

  return rows.join("\n");
}

export function exportPlanAsJson(plan: SavedEventPlan): string {
  return JSON.stringify(plan, null, 2);
}
