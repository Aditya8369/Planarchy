"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, Layers } from "lucide-react";
import { AgentTrioBoard } from "@/components/AgentTrioBoard";
import { PlanDeliverables } from "@/components/PlanDeliverables";
import { type SavedEventPlan } from "@/lib/schemas/event-plan";

export interface SharedPlanViewerProps {
  initialPlan: SavedEventPlan;
}

export function SharedPlanViewer({ initialPlan }: SharedPlanViewerProps) {
  const [plan, setPlan] = useState<SavedEventPlan>(initialPlan);

  const handleToggleChecklist = async (itemId: string, completed: boolean) => {
    setPlan((prev) => ({
      ...prev,
      finalDraft: {
        ...prev.finalDraft,
        checklist: prev.finalDraft.checklist.map((item) =>
          item.id === itemId ? { ...item, completed } : item
        ),
      },
    }));

    try {
      await fetch(`/api/plans/${plan.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itemId, completed }),
      });
    } catch {
      // Shared token links remain interactive client-side even if server store is ephemeral
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <header className="no-print border-b border-[#e4e1d8] bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#141418] text-white">
              <Layers className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <p className="font-display text-lg font-bold text-[#141418]">
                Planarchy
              </p>
              <p className="text-xs text-[#4b5563]">Shared Verified Event Plan</p>
            </div>
          </div>

          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#e4e1d8] bg-[#faf9f6] px-3.5 py-2 text-xs font-semibold text-[#141418] hover:bg-[#f3f1eb]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Create New Plan
          </Link>
        </div>
      </header>

      <main
        id="main-content"
        className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-6 sm:px-6 lg:px-8"
      >
        <PlanDeliverables plan={plan} onToggleChecklist={handleToggleChecklist} />
        <div className="no-print">
          <AgentTrioBoard
            isRunning={false}
            mode={plan.modeUsed}
            modelName={plan.modelName}
            mastermindPlan={plan.mastermindPlan}
            reviewsByRound={plan.rounds.map((r) => ({
              round: r.round,
              review: r.review,
            }))}
            trace={plan.trace}
          />
        </div>
      </main>
    </div>
  );
}
