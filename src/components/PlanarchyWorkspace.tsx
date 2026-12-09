"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertCircle, Layers } from "lucide-react";
import { AgentTrioBoard } from "@/components/AgentTrioBoard";
import { EventBriefForm } from "@/components/EventBriefForm";
import { PlanDeliverables } from "@/components/PlanDeliverables";
import { SavedPlansDrawer } from "@/components/SavedPlansDrawer";
import {
  applyChecklistToggle,
  readLocalPlans,
  streamPlanRun,
  toggleChecklistRemote,
  writeLocalPlans,
} from "@/lib/client/plan-api";
import {
  type AgentLogEntry,
  type DevilsAdvocateReview,
  type EventBriefInput,
  type MastermindPlan,
  type SavedEventPlan,
  type StreamAgentEvent,
} from "@/lib/schemas/event-plan";
import { type PlanSummary, toPlanSummary } from "@/lib/storage/plan-summary";

export function PlanarchyWorkspace() {
  const [serverGeminiConfigured, setServerGeminiConfigured] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [runMode, setRunMode] = useState<"gemini" | "demo" | null>(null);
  const [modelName, setModelName] = useState<string | null>(null);
  const [mastermindPlan, setMastermindPlan] = useState<MastermindPlan | null>(
    null
  );
  const [reviewsByRound, setReviewsByRound] = useState<
    Array<{ round: number; review: DevilsAdvocateReview }>
  >([]);
  const [trace, setTrace] = useState<AgentLogEntry[]>([]);
  const [completedPlan, setCompletedPlan] = useState<SavedEventPlan | null>(
    null
  );
  const [savedSummaries, setSavedSummaries] = useState<PlanSummary[]>([]);

  const refreshSavedPlans = useCallback(async () => {
    const local = readLocalPlans();
    try {
      const res = await fetch("/api/plans");
      if (res.ok) {
        const data = (await res.json()) as { plans: PlanSummary[] };
        const serverIds = new Set(data.plans.map((p) => p.id));
        setSavedSummaries([
          ...data.plans,
          ...local.filter((lp) => !serverIds.has(lp.id)).map(toPlanSummary),
        ]);
        return;
      }
    } catch {
      // Fall back to localStorage cache
    }
    setSavedSummaries(local.map(toPlanSummary));
  }, []);

  useEffect(() => {
    void (async () => {
      try {
        const res = await fetch("/api/health");
        if (res.ok) {
          const data = (await res.json()) as {
            serverGeminiConfigured?: boolean;
          };
          setServerGeminiConfigured(Boolean(data.serverGeminiConfigured));
        }
      } catch {
        // Ignore health probe failures
      }
      await refreshSavedPlans();
    })();
  }, [refreshSavedPlans]);

  const handleStreamEvent = useCallback(
    (event: StreamAgentEvent) => {
      switch (event.type) {
        case "run_started":
          setRunMode(event.mode);
          setModelName(event.modelName);
          break;
        case "agent_log":
          setTrace((prev) => [...prev, event.entry]);
          break;
        case "mastermind_plan":
          setMastermindPlan(event.plan);
          break;
        case "devils_advocate_review":
          setReviewsByRound((prev) => [
            ...prev,
            { round: event.round, review: event.review },
          ]);
          break;
        case "plan_completed": {
          setCompletedPlan(event.plan);
          const existingLocal = readLocalPlans().filter(
            (p) => p.id !== event.plan.id
          );
          writeLocalPlans([event.plan, ...existingLocal]);
          void refreshSavedPlans();
          break;
        }
      }
    },
    [refreshSavedPlans]
  );

  const handleRun = async (brief: EventBriefInput, byokKey?: string) => {
    setIsRunning(true);
    setErrorMessage(null);
    setMastermindPlan(null);
    setReviewsByRound([]);
    setTrace([]);
    setCompletedPlan(null);

    try {
      await streamPlanRun(brief, { byokKey, onEvent: handleStreamEvent });
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to generate event plan."
      );
    } finally {
      setIsRunning(false);
    }
  };

  const handleToggleChecklist = async (itemId: string, completed: boolean) => {
    if (!completedPlan) return;

    const optimistic = applyChecklistToggle(completedPlan, itemId, completed);
    setCompletedPlan(optimistic);
    writeLocalPlans(
      readLocalPlans().map((p) => (p.id === optimistic.id ? optimistic : p))
    );
    await toggleChecklistRemote(completedPlan.id, itemId, completed);
  };

  const handleSelectSavedPlan = async (id: string) => {
    setErrorMessage(null);
    let plan: SavedEventPlan | null = null;
    try {
      const res = await fetch(`/api/plans/${id}`);
      if (res.ok) {
        const data = (await res.json()) as { plan: SavedEventPlan };
        plan = data.plan;
      }
    } catch {
      // Fallback to localStorage
    }
    if (!plan) {
      plan = readLocalPlans().find((p) => p.id === id) ?? null;
    }
    if (!plan) {
      setErrorMessage("Could not load the selected plan.");
      return;
    }

    setRunMode(plan.modeUsed);
    setModelName(plan.modelName);
    setMastermindPlan(plan.mastermindPlan);
    setReviewsByRound(
      plan.rounds.map((r) => ({ round: r.round, review: r.review }))
    );
    setTrace(plan.trace);
    setCompletedPlan(plan);
  };

  const handleDeleteSavedPlan = async (id: string) => {
    writeLocalPlans(readLocalPlans().filter((p) => p.id !== id));
    if (completedPlan?.id === id) {
      setCompletedPlan(null);
    }
    try {
      await fetch(`/api/plans/${id}`, { method: "DELETE" });
    } catch {
      // Ignore
    }
    await refreshSavedPlans();
  };

  return (
    <div className="min-h-screen flex flex-col">
      <header className="no-print border-b border-[#e4e1d8] bg-white/90 backdrop-blur-xs">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#141418] text-white">
              <Layers className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="font-display text-xl font-bold tracking-tight text-[#141418]">
                Planarchy
              </h1>
              <p className="text-xs text-[#4b5563]">
                The Agent Trio · Mastermind + Workhorse + Devil&apos;s Advocate
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs font-semibold">
            <span
              className={`rounded-full px-3 py-1 border ${
                serverGeminiConfigured
                  ? "border-[#a7f3d0] bg-[#ecfdf5] text-[#047857]"
                  : "border-[#e4e1d8] bg-[#faf9f6] text-[#4b5563]"
              }`}
            >
              {serverGeminiConfigured
                ? "Server Gemini API Ready"
                : "Demo Mode + Optional BYOK Gemini"}
            </span>
          </div>
        </div>
      </header>

      <main
        id="main-content"
        className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-6 sm:px-6 lg:px-8"
      >
        <div className="no-print">
          <EventBriefForm
            isRunning={isRunning}
            serverGeminiConfigured={serverGeminiConfigured}
            onSubmit={handleRun}
          />
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-[#fecaca] bg-[#fef2f2] p-4 text-sm text-[#b91c1c]"
          >
            <AlertCircle
              className="mt-0.5 h-5 w-5 shrink-0"
              aria-hidden="true"
            />
            <div>
              <p className="font-semibold">Planning run interrupted</p>
              <p>{errorMessage}</p>
            </div>
          </div>
        )}

        <div className="no-print">
          <AgentTrioBoard
            isRunning={isRunning}
            mode={runMode}
            modelName={modelName}
            mastermindPlan={mastermindPlan}
            reviewsByRound={reviewsByRound}
            trace={trace}
          />
        </div>

        {completedPlan && (
          <PlanDeliverables
            plan={completedPlan}
            onToggleChecklist={handleToggleChecklist}
          />
        )}

        <SavedPlansDrawer
          plans={savedSummaries}
          activePlanId={completedPlan?.id}
          onSelectPlan={handleSelectSavedPlan}
          onDeletePlan={handleDeleteSavedPlan}
        />
      </main>
    </div>
  );
}
