"use client";

import Link from "next/link";
import { FolderClock, Trash2 } from "lucide-react";
import { formatCurrency } from "@/lib/schemas/event-plan";
import { type PlanSummary } from "@/lib/storage/plan-summary";

export interface SavedPlansDrawerProps {
  plans: PlanSummary[];
  activePlanId?: string;
  onSelectPlan: (id: string) => void;
  onDeletePlan: (id: string) => void;
}

export function SavedPlansDrawer({
  plans,
  activePlanId,
  onSelectPlan,
  onDeletePlan,
}: SavedPlansDrawerProps) {
  if (plans.length === 0) return null;

  return (
    <section
      aria-labelledby="saved-plans-heading"
      className="no-print rounded-2xl border border-[#e4e1d8] bg-white p-5 shadow-xs"
    >
      <div className="flex items-center gap-2 border-b border-[#e4e1d8] pb-3">
        <FolderClock className="h-4 w-4 text-[#3730a3]" aria-hidden="true" />
        <h2
          id="saved-plans-heading"
          className="font-display text-base font-bold text-[#141418]"
        >
          Saved Event Plans ({plans.length})
        </h2>
      </div>

      <ul className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {plans.map((p) => {
          const isActive = p.id === activePlanId;
          return (
            <li
              key={p.id}
              className={`flex items-start justify-between gap-2 rounded-xl border p-3 transition ${
                isActive
                  ? "border-[#3730a3] bg-[#eef2ff]/60"
                  : "border-[#e4e1d8] bg-[#faf9f6]"
              }`}
            >
              <div className="min-w-0 flex-1">
                <button
                  type="button"
                  onClick={() => onSelectPlan(p.id)}
                  className="text-left font-display text-sm font-bold text-[#141418] hover:text-[#3730a3] truncate block w-full"
                >
                  {p.title}
                </button>
                <p className="mt-0.5 font-mono-num text-xs text-[#4b5563]">
                  {p.eventDate} · {formatCurrency(p.budget, p.currency)} · {p.guestCount} guests
                </p>
                <div className="mt-1.5 flex items-center gap-3 text-[11px]">
                  <span className="font-medium text-[#047857]">
                    {p.roundsCompleted} round{p.roundsCompleted === 1 ? "" : "s"} ·{" "}
                    {p.issuesResolved} fixed
                  </span>
                  <Link
                    href={`/plans/${p.id}`}
                    className="font-semibold text-[#3730a3] hover:underline"
                  >
                    Open page
                  </Link>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onDeletePlan(p.id)}
                aria-label={`Delete saved plan ${p.title}`}
                className="rounded-lg p-1.5 text-[#6b7280] hover:bg-[#fef2f2] hover:text-[#b91c1c]"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
