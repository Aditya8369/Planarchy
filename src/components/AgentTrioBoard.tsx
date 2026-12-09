"use client";

import { useState } from "react";
import {
  AlertTriangle,
  BrainCircuit,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Hammer,
  Loader2,
  ShieldAlert,
} from "lucide-react";
import {
  type AgentLogEntry,
  type DevilsAdvocateReview,
  type MastermindPlan,
} from "@/lib/schemas/event-plan";

export interface AgentTrioBoardProps {
  isRunning: boolean;
  mode: "gemini" | "demo" | null;
  modelName: string | null;
  mastermindPlan: MastermindPlan | null;
  reviewsByRound: Array<{ round: number; review: DevilsAdvocateReview }>;
  trace: AgentLogEntry[];
}

export function AgentTrioBoard({
  isRunning,
  mode,
  modelName,
  mastermindPlan,
  reviewsByRound,
  trace,
}: AgentTrioBoardProps) {
  const [showTrace, setShowTrace] = useState(true);

  const latestRound = reviewsByRound[reviewsByRound.length - 1];
  const latestLog = trace[trace.length - 1];
  const currentRoundNumber =
    latestLog?.round ?? reviewsByRound[reviewsByRound.length - 1]?.round ?? 1;

  const workhorseStepsDone = new Set(
    trace
      .filter((t) => t.agent === "workhorse" && (t.status === "info" || t.status === "fixed"))
      .map((t) => t.detail)
  );

  const mastermindStatus = mastermindPlan
    ? "Assigned"
    : isRunning
      ? "Decomposing..."
      : "Standby";

  const workhorseStatus = latestRound?.review.verdict === "approved"
    ? "Verified"
    : isRunning && mastermindPlan
      ? `Executing Round ${currentRoundNumber}...`
      : workhorseStepsDone.size > 0
        ? "Completed"
        : "Standby";

  const daStatus = latestRound
    ? latestRound.review.verdict === "approved"
      ? `Approved (${latestRound.review.confidenceScore}%)`
      : `Rejected Round ${latestRound.round}`
    : isRunning
      ? "Awaiting Draft"
      : "Standby";

  return (
    <section
      aria-labelledby="trio-heading"
      className="rounded-2xl border border-[#e4e1d8] bg-white p-5 sm:p-6 shadow-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e4e1d8] pb-4">
        <div>
          <h2
            id="trio-heading"
            className="font-display text-lg font-bold tracking-tight text-[#141418]"
          >
            The Agent Trio War Room
          </h2>
          <p className="text-sm text-[#4b5563]">
            Mastermind decomposes, Workhorse builds, Devil&apos;s Advocate stress-tests and rejects flaws until verified.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {mode && (
            <span className="font-mono-num rounded-full border border-[#e4e1d8] bg-[#faf9f6] px-3 py-1 text-xs font-medium text-[#141418]">
              {mode === "gemini" ? "Gemini Live" : "Demo Simulation"} · {modelName}
            </span>
          )}
          <div
            role="status"
            aria-live="polite"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#f3f1eb] px-3 py-1 text-xs font-semibold text-[#141418]"
          >
            {isRunning && (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#3730a3]" aria-hidden="true" />
            )}
            <span>
              {latestLog ? latestLog.action : "Ready to plan your event"}
            </span>
          </div>
        </div>
      </div>

      {/* Three Agent Cards */}
      <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* 1. MASTERMIND */}
        <article className="rounded-xl border border-[#c7d2fe] bg-[#eef2ff]/45 p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#3730a3] text-white">
                <BrainCircuit className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <h3 className="font-display text-sm font-bold text-[#1e1b4b]">
                  1. Mastermind
                </h3>
                <p className="text-xs text-[#4338ca]">Strategist & Task Router</p>
              </div>
            </div>
            <span className="font-mono-num rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold text-[#3730a3] border border-[#c7d2fe]">
              {mastermindStatus}
            </span>
          </div>

          {mastermindPlan ? (
            <div className="mt-3 space-y-2.5 text-xs text-[#1e1b4b]">
              <p className="leading-relaxed">{mastermindPlan.strategySummary}</p>
              <ul className="space-y-1.5" aria-label="Mastermind assigned steps">
                {mastermindPlan.steps.map((step) => (
                  <li
                    key={step.id}
                    className="flex items-start gap-2 rounded-lg bg-white/90 px-2.5 py-2 border border-[#e0e7ff]"
                  >
                    <span className="font-mono-num mt-0.5 rounded bg-[#eef2ff] px-1.5 py-0.5 text-[10px] font-bold uppercase text-[#3730a3]">
                      {step.domain}
                    </span>
                    <span className="font-medium text-[#141418]">{step.title}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="mt-3 text-xs text-[#4b5563]">
              Breaks the brief into schedule, budget, and checklist work packages with strict constraints.
            </p>
          )}
        </article>

        {/* 2. WORKHORSE */}
        <article className="rounded-xl border border-[#99f6e4] bg-[#f0fdfa]/55 p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0f766e] text-white">
                <Hammer className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <h3 className="font-display text-sm font-bold text-[#134e4a]">
                  2. Workhorse
                </h3>
                <p className="text-xs text-[#0f766e]">Executor & Patch Builder</p>
              </div>
            </div>
            <span className="font-mono-num rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold text-[#0f766e] border border-[#99f6e4]">
              {workhorseStatus}
            </span>
          </div>

          <div className="mt-3 space-y-2 text-xs">
            {trace.filter((t) => t.agent === "workhorse").length > 0 ? (
              <ul className="space-y-1.5" aria-label="Workhorse activity">
                {trace
                  .filter((t) => t.agent === "workhorse")
                  .slice(-5)
                  .map((entry) => (
                    <li
                      key={entry.id}
                      className="flex items-start gap-2 rounded-lg bg-white/90 px-2.5 py-2 border border-[#ccfbf1]"
                    >
                      <CheckCircle2
                        className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                          entry.status === "fixed"
                            ? "text-[#3730a3]"
                            : "text-[#0f766e]"
                        }`}
                        aria-hidden="true"
                      />
                      <div>
                        <span className="font-semibold text-[#141418]">
                          R{entry.round}: {entry.action}
                        </span>
                        <p className="text-[#4b5563] line-clamp-2">{entry.detail}</p>
                      </div>
                    </li>
                  ))}
              </ul>
            ) : (
              <p className="text-[#4b5563]">
                Executes assigned steps in parallel and patches any defects flagged by Devil&apos;s Advocate.
              </p>
            )}
          </div>
        </article>

        {/* 3. DEVIL'S ADVOCATE */}
        <article
          className={`rounded-xl border p-4 ${
            latestRound?.review.verdict === "approved"
              ? "border-[#a7f3d0] bg-[#ecfdf5]/60"
              : "border-[#fecaca] bg-[#fef2f2]/55"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span
                className={`flex h-8 w-8 items-center justify-center rounded-lg text-white ${
                  latestRound?.review.verdict === "approved"
                    ? "bg-[#047857]"
                    : "bg-[#b91c1c]"
                }`}
              >
                <ShieldAlert className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <h3 className="font-display text-sm font-bold text-[#141418]">
                  3. Devil&apos;s Advocate
                </h3>
                <p
                  className={`text-xs ${
                    latestRound?.review.verdict === "approved"
                      ? "text-[#047857]"
                      : "text-[#b91c1c]"
                  }`}
                >
                  Auditor & Risk Critic
                </p>
              </div>
            </div>
            <span
              className={`font-mono-num rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold border ${
                latestRound?.review.verdict === "approved"
                  ? "border-[#a7f3d0] text-[#047857]"
                  : "border-[#fecaca] text-[#b91c1c]"
              }`}
            >
              {daStatus}
            </span>
          </div>

          <div className="mt-3 space-y-2 text-xs">
            {reviewsByRound.length > 0 ? (
              <div className="space-y-2">
                {reviewsByRound.map(({ round, review }) => (
                  <div
                    key={round}
                    className="rounded-lg border border-[#e4e1d8] bg-white/95 p-2.5"
                  >
                    <div className="flex items-center justify-between font-semibold">
                      <span className="font-mono-num text-[#141418]">
                        Round {round} Review
                      </span>
                      <span
                        className={
                          review.verdict === "approved"
                            ? "text-[#047857]"
                            : "text-[#b91c1c]"
                        }
                      >
                        {review.verdict === "approved"
                          ? "APPROVED"
                          : `SENT BACK (${review.issues.length} issue${review.issues.length === 1 ? "" : "s"})`}
                      </span>
                    </div>
                    {review.issues.length > 0 && (
                      <ul className="mt-1.5 space-y-1 text-[#4b5563]">
                        {review.issues.slice(0, 3).map((iss) => (
                          <li key={iss.id} className="flex items-start gap-1.5">
                            <AlertTriangle
                              className="mt-0.5 h-3 w-3 shrink-0 text-[#b91c1c]"
                              aria-hidden="true"
                            />
                            <span>{iss.title}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[#4b5563]">
                Runs deterministic math & overlap checks plus adversarial risk review before approving any plan.
              </p>
            )}
          </div>
        </article>
      </div>

      {/* Collapsible Collaboration Trace */}
      {trace.length > 0 && (
        <div className="mt-5 border-t border-[#e4e1d8] pt-4">
          <button
            type="button"
            onClick={() => setShowTrace((v) => !v)}
            aria-expanded={showTrace}
            aria-controls="collaboration-trace-log"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#141418] hover:text-[#3730a3]"
          >
            {showTrace ? (
              <ChevronUp className="h-4 w-4" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4" aria-hidden="true" />
            )}
            Collaboration Feed ({trace.length} events)
          </button>

          {showTrace && (
            <ol
              id="collaboration-trace-log"
              className="mt-3 max-h-60 space-y-2 overflow-y-auto pr-1"
            >
              {trace.map((entry) => (
                <li
                  key={entry.id}
                  className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1 rounded-lg border border-[#e4e1d8] bg-[#faf9f6] px-3 py-2 text-xs"
                >
                  <span className="font-mono-num text-[11px] font-semibold text-[#4b5563]">
                    R{entry.round}
                  </span>
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                      entry.agent === "mastermind"
                        ? "bg-[#eef2ff] text-[#3730a3]"
                        : entry.agent === "workhorse"
                          ? "bg-[#f0fdfa] text-[#0f766e]"
                          : "bg-[#fef2f2] text-[#b91c1c]"
                    }`}
                  >
                    {entry.agent.replace("_", " ")}
                  </span>
                  <span className="font-semibold text-[#141418]">{entry.action}</span>
                  <span className="text-[#4b5563]">{entry.detail}</span>
                </li>
              ))}
            </ol>
          )}
        </div>
      )}
    </section>
  );
}
