import { type CurrencyCode, type SavedEventPlan } from "@/lib/schemas/event-plan";

/** Lightweight summary projection for saved event plan listings. */
export interface PlanSummary {
  id: string;
  title: string;
  eventType: string;
  eventDate: string;
  budget: number;
  currency: CurrencyCode;
  guestCount: number;
  modeUsed: "gemini" | "demo";
  roundsCompleted: number;
  issuesResolved: number;
  createdAt: string;
}

/** Converts a full saved plan record into a compact listing summary. */
export function toPlanSummary(plan: SavedEventPlan): PlanSummary {
  return {
    id: plan.id,
    title: plan.mastermindPlan.eventTitle,
    eventType: plan.brief.eventType,
    eventDate: plan.brief.eventDate,
    budget: plan.brief.budget,
    currency: plan.brief.currency,
    guestCount: plan.brief.guestCount,
    modeUsed: plan.modeUsed,
    roundsCompleted: plan.metrics.roundsCompleted,
    issuesResolved: plan.metrics.issuesResolved,
    createdAt: plan.createdAt,
  };
}
