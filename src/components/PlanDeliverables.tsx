"use client";

import { useRef, useState } from "react";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  MapPin,
  ShieldCheck,
  UserCheck,
  Wallet,
} from "lucide-react";
import { ShareExportBar } from "@/components/ShareExportBar";
import {
  formatCurrency,
  type SavedEventPlan,
  timeToMinutes,
} from "@/lib/schemas/event-plan";
import {
  computeBudgetSummary,
  sortScheduleItems,
} from "@/lib/validators/deterministic";

type TabId = "schedule" | "budget" | "checklist" | "audit";

const TABS: Array<{ id: TabId; label: string }> = [
  { id: "schedule", label: "Schedule" },
  { id: "budget", label: "Budget Split" },
  { id: "checklist", label: "Action Checklist" },
  { id: "audit", label: "Devil's Advocate Audit" },
];

const BAR_COLORS = [
  "bg-[#3730a3]",
  "bg-[#0f766e]",
  "bg-[#b45309]",
  "bg-[#0369a1]",
  "bg-[#6d28d9]",
  "bg-[#475569]",
];

export interface PlanDeliverablesProps {
  plan: SavedEventPlan;
  onToggleChecklist?: (itemId: string, completed: boolean) => void;
}

export function PlanDeliverables({
  plan,
  onToggleChecklist,
}: PlanDeliverablesProps) {
  const [activeTab, setActiveTab] = useState<TabId>("schedule");
  const [phaseFilter, setPhaseFilter] = useState<
    "all" | "pre-event" | "day-of" | "post-event"
  >("all");
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const { brief, mastermindPlan, finalDraft, rounds, metrics } = plan;
  const currency = brief.currency;
  const sortedSchedule = sortScheduleItems(finalDraft.schedule);
  const budgetSummary = computeBudgetSummary(finalDraft, brief.budget);

  const completedCount = finalDraft.checklist.filter((c) => c.completed).length;
  const completionPct =
    finalDraft.checklist.length > 0
      ? Math.round((completedCount / finalDraft.checklist.length) * 100)
      : 0;

  const filteredChecklist = finalDraft.checklist.filter((item) =>
    phaseFilter === "all" ? true : item.phase === phaseFilter
  );

  const handleTabKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    index: number
  ) => {
    let nextIndex = index;
    if (e.key === "ArrowRight") {
      nextIndex = (index + 1) % TABS.length;
    } else if (e.key === "ArrowLeft") {
      nextIndex = (index - 1 + TABS.length) % TABS.length;
    } else if (e.key === "Home") {
      nextIndex = 0;
    } else if (e.key === "End") {
      nextIndex = TABS.length - 1;
    } else {
      return;
    }
    e.preventDefault();
    setActiveTab(TABS[nextIndex].id);
    tabRefs.current[nextIndex]?.focus();
  };

  return (
    <section
      aria-labelledby="deliverables-heading"
      className="rounded-2xl border border-[#e4e1d8] bg-white p-5 sm:p-6 shadow-xs"
    >
      {/* Header & Metrics */}
      <div className="flex flex-col gap-4 border-b border-[#e4e1d8] pb-5 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-[#ecfdf5] px-2.5 py-0.5 text-xs font-semibold text-[#047857] border border-[#a7f3d0]">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Verified in {metrics.roundsCompleted} Round
              {metrics.roundsCompleted === 1 ? "" : "s"}
            </span>
            <span className="font-mono-num text-xs text-[#4b5563]">
              {metrics.issuesCaught} risk{metrics.issuesCaught === 1 ? "" : "s"} caught ·{" "}
              {metrics.issuesResolved} resolved
            </span>
          </div>
          <h2
            id="deliverables-heading"
            className="font-display mt-2 text-2xl font-bold tracking-tight text-[#141418]"
          >
            {mastermindPlan.eventTitle}
          </h2>
          <p className="mt-1 text-sm text-[#4b5563]">
            {brief.eventType} · {brief.eventDate} ({brief.startTime}–{brief.endTime}) ·{" "}
            {brief.guestCount} guests ·{" "}
            {brief.venueOrFormat || "Venue flexible"}
          </p>
        </div>

        <ShareExportBar plan={plan} />
      </div>

      {/* KPI Summary Strip */}
      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-[#e4e1d8] bg-[#faf9f6] p-3.5">
          <p className="text-xs font-medium text-[#4b5563]">Allocated / Cap</p>
          <p className="font-mono-num mt-1 text-lg font-bold text-[#141418]">
            {formatCurrency(budgetSummary.totalAllocated, currency)}
          </p>
          <p className="font-mono-num text-xs text-[#4b5563]">
            of {formatCurrency(brief.budget, currency)} ({budgetSummary.utilizationPct}%)
          </p>
        </div>

        <div className="rounded-xl border border-[#e4e1d8] bg-[#faf9f6] p-3.5">
          <p className="text-xs font-medium text-[#4b5563]">Cost Per Guest</p>
          <p className="font-mono-num mt-1 text-lg font-bold text-[#141418]">
            {formatCurrency(
              budgetSummary.totalAllocated / Math.max(1, brief.guestCount),
              currency
            )}
          </p>
          <p className="font-mono-num text-xs text-[#4b5563]">
            Contingency: {formatCurrency(budgetSummary.contingencyReserve, currency)}
          </p>
        </div>

        <div className="rounded-xl border border-[#e4e1d8] bg-[#faf9f6] p-3.5">
          <p className="text-xs font-medium text-[#4b5563]">Schedule Blocks</p>
          <p className="font-mono-num mt-1 text-lg font-bold text-[#141418]">
            {sortedSchedule.length}
          </p>
          <p className="text-xs text-[#047857] font-medium">Zero clashes verified</p>
        </div>

        <div className="rounded-xl border border-[#e4e1d8] bg-[#faf9f6] p-3.5">
          <p className="text-xs font-medium text-[#4b5563]">Checklist Progress</p>
          <p className="font-mono-num mt-1 text-lg font-bold text-[#141418]">
            {completedCount}/{finalDraft.checklist.length}
          </p>
          <p className="font-mono-num text-xs text-[#4b5563]">{completionPct}% complete</p>
        </div>
      </div>

      {/* Accessible Tablist */}
      <div
        role="tablist"
        aria-label="Event plan sections"
        className="no-print mt-6 flex flex-wrap gap-2 border-b border-[#e4e1d8] pb-3"
      >
        {TABS.map((tab, idx) => {
          const isSelected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[idx] = el;
              }}
              id={`tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={isSelected}
              aria-controls={`panel-${tab.id}`}
              tabIndex={isSelected ? 0 : -1}
              onClick={() => setActiveTab(tab.id)}
              onKeyDown={(e) => handleTabKeyDown(e, idx)}
              className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
                isSelected
                  ? "bg-[#141418] text-white"
                  : "bg-[#faf9f6] text-[#4b5563] hover:bg-[#f3f1eb] hover:text-[#141418]"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: SCHEDULE */}
      <div
        id="panel-schedule"
        role="tabpanel"
        aria-labelledby="tab-schedule"
        hidden={activeTab !== "schedule"}
        className="mt-5"
      >
        <div className="flex items-center gap-2 mb-4">
          <CalendarClock className="h-5 w-5 text-[#3730a3]" aria-hidden="true" />
          <h3 className="font-display text-base font-bold text-[#141418]">
            Verified Run-of-Show ({brief.eventDate})
          </h3>
        </div>
        <ol className="space-y-3">
          {sortedSchedule.map((item) => {
            const durationMin = Math.max(
              0,
              timeToMinutes(item.endTime) - timeToMinutes(item.startTime)
            );
            return (
              <li
                key={item.id}
                className="print-break-avoid flex flex-col gap-3 rounded-xl border border-[#e4e1d8] bg-[#faf9f6]/60 p-4 sm:flex-row sm:items-start"
              >
                <div className="sm:w-40 shrink-0">
                  <div className="font-mono-num text-sm font-bold text-[#141418]">
                    {item.startTime} – {item.endTime}
                  </div>
                  <div className="mt-1 flex items-center gap-1.5">
                    <span className="font-mono-num text-xs text-[#4b5563]">
                      {durationMin} min
                    </span>
                    <span className="rounded-md border border-[#e4e1d8] bg-white px-2 py-0.5 text-[11px] font-semibold uppercase text-[#3730a3]">
                      {item.category}
                    </span>
                  </div>
                </div>

                <div className="flex-1">
                  <h4 className="font-display text-base font-bold text-[#141418]">
                    {item.title}
                  </h4>
                  <p className="mt-1 text-sm text-[#4b5563]">{item.description}</p>
                  <div className="mt-2.5 flex flex-wrap gap-4 text-xs text-[#4b5563]">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-[#0f766e]" aria-hidden="true" />
                      {item.location}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <UserCheck className="h-3.5 w-3.5 text-[#3730a3]" aria-hidden="true" />
                      {item.owner}
                    </span>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      </div>

      {/* TAB 2: BUDGET SPLIT */}
      <div
        id="panel-budget"
        role="tabpanel"
        aria-labelledby="tab-budget"
        hidden={activeTab !== "budget"}
        className="mt-5 space-y-5"
      >
        <div className="flex items-center gap-2">
          <Wallet className="h-5 w-5 text-[#0f766e]" aria-hidden="true" />
          <h3 className="font-display text-base font-bold text-[#141418]">
            Budget Split & Cost Reconciliation
          </h3>
        </div>

        {/* Visual Stacked Bar */}
        <div className="rounded-xl border border-[#e4e1d8] bg-[#faf9f6] p-4">
          <div className="flex justify-between text-xs font-semibold text-[#141418] mb-2">
            <span>Allocation Breakdown</span>
            <span className="font-mono-num">
              Remaining Unallocated:{" "}
              {formatCurrency(Math.max(0, budgetSummary.remainingBudget), currency)}
            </span>
          </div>
          <div
            className="flex h-4 w-full overflow-hidden rounded-full bg-[#e4e1d8]"
            role="img"
            aria-label="Visual budget distribution across categories"
          >
            {finalDraft.budget.items.map((item, idx) => {
              const pct =
                brief.budget > 0 ? (item.amount / brief.budget) * 100 : 0;
              return (
                <div
                  key={item.id}
                  style={{ width: `${Math.max(2, pct)}%` }}
                  className={BAR_COLORS[idx % BAR_COLORS.length]}
                  title={`${item.category}: ${formatCurrency(item.amount, currency)}`}
                />
              );
            })}
            <div
              style={{
                width: `${Math.max(
                  2,
                  brief.budget > 0
                    ? (finalDraft.budget.contingencyReserve / brief.budget) * 100
                    : 0
                )}%`,
              }}
              className="bg-[#94a3b8]"
              title={`Contingency Reserve: ${formatCurrency(finalDraft.budget.contingencyReserve, currency)}`}
            />
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-[#e4e1d8]">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#faf9f6] text-xs font-semibold uppercase text-[#4b5563]">
              <tr>
                <th scope="col" className="px-4 py-3">Category</th>
                <th scope="col" className="px-4 py-3">Line Item</th>
                <th scope="col" className="px-4 py-3">Priority</th>
                <th scope="col" className="px-4 py-3 text-right">Amount</th>
                <th scope="col" className="px-4 py-3 text-right">Share</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e4e1d8]">
              {finalDraft.budget.items.map((item, idx) => {
                const share =
                  brief.budget > 0
                    ? Math.round((item.amount / brief.budget) * 1000) / 10
                    : 0;
                return (
                  <tr key={item.id} className="bg-white">
                    <td className="px-4 py-3 font-medium text-[#141418]">
                      <span className="inline-flex items-center gap-2">
                        <span
                          className={`h-2.5 w-2.5 rounded-full ${BAR_COLORS[idx % BAR_COLORS.length]}`}
                          aria-hidden="true"
                        />
                        {item.category}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-[#141418]">{item.item}</div>
                      <div className="text-xs text-[#4b5563]">{item.rationale}</div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded-md bg-[#f3f1eb] px-2 py-0.5 text-xs font-semibold capitalize text-[#141418]">
                        {item.priority}
                      </span>
                    </td>
                    <td className="font-mono-num px-4 py-3 text-right font-semibold text-[#141418]">
                      {formatCurrency(item.amount, currency)}
                    </td>
                    <td className="font-mono-num px-4 py-3 text-right text-xs text-[#4b5563]">
                      {share}%
                    </td>
                  </tr>
                );
              })}
              <tr className="bg-[#faf9f6]">
                <td className="px-4 py-3 font-medium text-[#141418]">Reserve</td>
                <td className="px-4 py-3">
                  <div className="font-medium text-[#141418]">Contingency Reserve</div>
                  <div className="text-xs text-[#4b5563]">
                    Protected safety buffer for unexpected vendor/guest needs
                  </div>
                </td>
                <td className="px-4 py-3">
                  <span className="rounded-md bg-[#ecfdf5] px-2 py-0.5 text-xs font-semibold text-[#047857]">
                    essential
                  </span>
                </td>
                <td className="font-mono-num px-4 py-3 text-right font-semibold text-[#141418]">
                  {formatCurrency(finalDraft.budget.contingencyReserve, currency)}
                </td>
                <td className="font-mono-num px-4 py-3 text-right text-xs text-[#4b5563]">
                  {brief.budget > 0
                    ? Math.round(
                        (finalDraft.budget.contingencyReserve / brief.budget) * 1000
                      ) / 10
                    : 0}
                  %
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* TAB 3: ACTION CHECKLIST */}
      <div
        id="panel-checklist"
        role="tabpanel"
        aria-labelledby="tab-checklist"
        hidden={activeTab !== "checklist"}
        className="mt-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ClipboardCheck className="h-5 w-5 text-[#3730a3]" aria-hidden="true" />
            <h3 className="font-display text-base font-bold text-[#141418]">
              Action Checklist ({completedCount}/{finalDraft.checklist.length})
            </h3>
          </div>

          <div
            className="flex flex-wrap gap-1.5"
            role="group"
            aria-label="Filter checklist by phase"
          >
            {(["all", "pre-event", "day-of", "post-event"] as const).map((phase) => (
              <button
                key={phase}
                type="button"
                onClick={() => setPhaseFilter(phase)}
                aria-pressed={phaseFilter === phase}
                className={`rounded-lg px-3 py-1 text-xs font-semibold capitalize transition ${
                  phaseFilter === phase
                    ? "bg-[#3730a3] text-white"
                    : "border border-[#e4e1d8] bg-white text-[#4b5563] hover:bg-[#faf9f6]"
                }`}
              >
                {phase}
              </button>
            ))}
          </div>
        </div>

        {/* Progress Bar */}
        <div className="h-2 w-full overflow-hidden rounded-full bg-[#f3f1eb]">
          <div
            className="h-full bg-[#0f766e] transition-all"
            style={{ width: `${completionPct}%` }}
          />
        </div>

        <ul className="space-y-2.5">
          {filteredChecklist.map((task) => (
            <li
              key={task.id}
              className={`flex items-start gap-3 rounded-xl border p-3.5 transition ${
                task.completed
                  ? "border-[#a7f3d0] bg-[#ecfdf5]/50"
                  : "border-[#e4e1d8] bg-white"
              }`}
            >
              <input
                id={`chk-box-${task.id}`}
                type="checkbox"
                checked={task.completed}
                onChange={(e) => onToggleChecklist?.(task.id, e.target.checked)}
                className="mt-1 h-4 w-4 rounded border-[#d6d3c9] text-[#0f766e] focus:ring-[#3730a3]"
              />
              <label htmlFor={`chk-box-${task.id}`} className="flex-1 cursor-pointer">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono-num rounded bg-[#f3f1eb] px-2 py-0.5 text-[11px] font-bold text-[#141418]">
                    {task.dueRelative}
                  </span>
                  <span className="rounded bg-[#eef2ff] px-2 py-0.5 text-[11px] font-semibold uppercase text-[#3730a3]">
                    {task.phase}
                  </span>
                  <span
                    className={`rounded px-2 py-0.5 text-[11px] font-semibold uppercase ${
                      task.priority === "high"
                        ? "bg-[#fef2f2] text-[#b91c1c]"
                        : "bg-[#faf9f6] text-[#4b5563]"
                    }`}
                  >
                    {task.priority}
                  </span>
                  <span className="text-xs text-[#4b5563]">· {task.owner}</span>
                </div>
                <p
                  className={`mt-1 text-sm font-semibold ${
                    task.completed
                      ? "line-through text-[#4b5563]"
                      : "text-[#141418]"
                  }`}
                >
                  {task.task}
                </p>
                <p className="mt-0.5 text-xs text-[#4b5563]">
                  Done when: {task.verificationNote}
                </p>
              </label>
            </li>
          ))}
        </ul>
      </div>

      {/* TAB 4: DEVIL'S ADVOCATE AUDIT */}
      <div
        id="panel-audit"
        role="tabpanel"
        aria-labelledby="tab-audit"
        hidden={activeTab !== "audit"}
        className="mt-5 space-y-4"
      >
        <h3 className="font-display text-base font-bold text-[#141418]">
          Iteration & Risk Verification Log
        </h3>

        {rounds.map((r) => (
          <div
            key={r.round}
            className="rounded-xl border border-[#e4e1d8] bg-[#faf9f6] p-4 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="font-mono-num rounded-md bg-[#141418] px-2.5 py-0.5 text-xs font-bold text-white">
                  Round {r.round}
                </span>
                <span className="text-sm font-semibold text-[#141418]">
                  Confidence: {r.review.confidenceScore}%
                </span>
              </div>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-3 py-0.5 text-xs font-bold ${
                  r.review.verdict === "approved"
                    ? "bg-[#ecfdf5] text-[#047857]"
                    : "bg-[#fef2f2] text-[#b91c1c]"
                }`}
              >
                {r.review.verdict === "approved" ? (
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {r.review.verdict === "approved"
                  ? "APPROVED"
                  : "REJECTED — SENT BACK TO WORKHORSE"}
              </span>
            </div>

            <p className="text-sm text-[#141418]">{r.review.summary}</p>

            {r.resolvedFromPrevious.length > 0 && (
              <div className="rounded-lg border border-[#a7f3d0] bg-[#ecfdf5] p-3 text-xs text-[#065f46]">
                <strong>Fixed since previous round:</strong>{" "}
                {r.resolvedFromPrevious.join(" • ")}
              </div>
            )}

            {r.review.issues.length > 0 && (
              <ul className="space-y-2">
                {r.review.issues.map((issue) => (
                  <li
                    key={issue.id}
                    className="rounded-lg border border-[#fecaca] bg-white p-3 text-xs"
                  >
                    <div className="flex flex-wrap items-center gap-2 font-semibold">
                      <span className="rounded bg-[#fef2f2] px-1.5 py-0.5 uppercase text-[#b91c1c]">
                        {issue.severity}
                      </span>
                      <span className="rounded bg-[#f3f1eb] px-1.5 py-0.5 uppercase text-[#4b5563]">
                        {issue.source}
                      </span>
                      <span className="text-[#141418]">{issue.title}</span>
                    </div>
                    <p className="mt-1 text-[#4b5563]">{issue.description}</p>
                    <p className="mt-1 font-medium text-[#3730a3]">
                      Required fix: {issue.requiredFix}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
