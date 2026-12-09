import {
  type AuditIssue,
  type DevilsAdvocateReview,
  type EventBriefInput,
  type EventPlanDraft,
  type MastermindPlan,
} from "@/lib/schemas/event-plan";

export interface StepCompletionCallback {
  (info: {
    stepId: string;
    domain: "schedule" | "budget" | "checklist";
    title: string;
  }): void;
}

export interface AgentProvider {
  readonly mode: "gemini" | "demo";
  readonly modelName: string;

  planWithMastermind(brief: EventBriefInput): Promise<MastermindPlan>;

  executeWithWorkhorse(params: {
    brief: EventBriefInput;
    mastermindPlan: MastermindPlan;
    round: number;
    previousDraft?: EventPlanDraft;
    reviewIssues?: AuditIssue[];
    onStepComplete?: StepCompletionCallback;
  }): Promise<EventPlanDraft>;

  auditWithDevilsAdvocate(params: {
    brief: EventBriefInput;
    mastermindPlan: MastermindPlan;
    draft: EventPlanDraft;
    round: number;
    deterministicIssues: AuditIssue[];
  }): Promise<DevilsAdvocateReview>;
}
