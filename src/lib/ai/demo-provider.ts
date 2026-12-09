import {
  type AgentProvider,
  type StepCompletionCallback,
} from "@/lib/ai/provider";
import {
  type AuditIssue,
  type BudgetItem,
  type ChecklistItem,
  type DevilsAdvocateReview,
  type EventBriefInput,
  type EventPlanDraft,
  formatCurrency,
  type MastermindPlan,
  type ScheduleItem,
  timeToMinutes,
} from "@/lib/schemas/event-plan";

function minutesToTime(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.round(totalMinutes)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

interface EventArchetype {
  key: "fest" | "workshop" | "birthday" | "hackathon" | "generic";
  defaultTitle: string;
  venueFallback: string;
  mainSessionTitle: string;
  secondarySessionTitle: string;
  cateringLabel: string;
  programLabel: string;
  checklistSpecific: Array<{
    phase: "pre-event" | "day-of" | "post-event";
    dueRelative: string;
    task: string;
    owner: string;
    category: string;
    verificationNote: string;
  }>;
}

function classifyArchetype(eventType: string): EventArchetype {
  const lower = eventType.toLowerCase();
  if (/fest|carnival|cultural|concert|gala/.test(lower)) {
    return {
      key: "fest",
      defaultTitle: `${eventType} Production Blueprint`,
      venueFallback: "Main Campus Quad & Auditorium",
      mainSessionTitle: "Opening Ceremony & Keynote Showcase",
      secondarySessionTitle: "Headline Performances & Flagship Competitions",
      cateringLabel: "Food Stalls, Hydration Stations & Performer Hospitality",
      programLabel: "Stage Production, Sound System & Lighting Rig",
      checklistSpecific: [
        {
          phase: "pre-event",
          dueRelative: "T-21 days",
          task: "Secure campus/municipal noise permits, fire safety NOC, and power backup generator booking.",
          owner: "Operations Lead",
          category: "Permits & Safety",
          verificationNote: "Signed permit PDF uploaded to ops folder",
        },
        {
          phase: "day-of",
          dueRelative: "Event Morning",
          task: "Run soundcheck and stage mic line-check for all performing slots.",
          owner: "AV Coordinator",
          category: "Tech & AV",
          verificationNote: "Zero feedback and backup mics tested",
        },
      ],
    };
  }
  if (/workshop|bootcamp|seminar|training|meetup/.test(lower)) {
    return {
      key: "workshop",
      defaultTitle: `${eventType} Curriculum & Ops Plan`,
      venueFallback: "Innovation Seminar Hall",
      mainSessionTitle: "Hands-On Lab Session I & Core Walkthrough",
      secondarySessionTitle: "Interactive Group Sprint & Q&A Clinic",
      cateringLabel: "Coffee, Tea Breaks & Working Lunch Boxes",
      programLabel: "Projector, High-Density Wi-Fi, Power Strips & Kits",
      checklistSpecific: [
        {
          phase: "pre-event",
          dueRelative: "T-7 days",
          task: "Stress-test Wi-Fi bandwidth for concurrent participant laptops and prepare printed/QR workbook links.",
          owner: "Tech & Content Lead",
          category: "Tech & Materials",
          verificationNote: "Speed test > 100 Mbps with backup hotspot ready",
        },
        {
          phase: "day-of",
          dueRelative: "T-60 mins",
          task: "Lay out extension cords, HDMI adapters, and participant welcome packets at every table.",
          owner: "Venue Host",
          category: "Room Readiness",
          verificationNote: "Power outlet accessible at every seat",
        },
      ],
    };
  }
  if (/birthday|party|anniversary|celebration/.test(lower)) {
    return {
      key: "birthday",
      defaultTitle: `${eventType} Celebration Plan`,
      venueFallback: "Private Banquet Lounge / Garden",
      mainSessionTitle: "Welcome Mocktails, Icebreakers & Main Feast",
      secondarySessionTitle: "Cake Cutting, Toast & Music / Games Hour",
      cateringLabel: "Buffet Catering, Custom Cake & Beverages",
      programLabel: "Decor, Lighting, Music Playlist & Photo Backdrop",
      checklistSpecific: [
        {
          phase: "pre-event",
          dueRelative: "T-10 days",
          task: "Confirm dietary restrictions (vegan/gluten-free/nut allergies) and finalize custom cake design.",
          owner: "Host & Catering Lead",
          category: "Food & Guests",
          verificationNote: "Final headcount & dietary sheet sent to caterer",
        },
        {
          phase: "day-of",
          dueRelative: "T-90 mins",
          task: "Receive cake delivery, chill beverages, and test ambient lighting & music speakers.",
          owner: "Decor & Hospitality Lead",
          category: "Setup",
          verificationNote: "Cake stored safely & playlist queued",
        },
      ],
    };
  }
  if (/hackathon|hack|ideathon/.test(lower)) {
    return {
      key: "hackathon",
      defaultTitle: `${eventType} Execution Blueprint`,
      venueFallback: "Engineering Commons & Hacking Floor",
      mainSessionTitle: "Opening Brief, Team Formation & Hacking Kickoff",
      secondarySessionTitle: "Mentor Office Hours, Demo Expo & Judging",
      cateringLabel: "Meals, Midnight Snacks & Hydration Bar",
      programLabel: "Wi-Fi Mesh, Power Drops, Swag & Judging Rubrics",
      checklistSpecific: [
        {
          phase: "pre-event",
          dueRelative: "T-14 days",
          task: "Confirm judge rubric sheets, sponsor API credits, and overnight venue security clearance.",
          owner: "Hackathon Director",
          category: "Judging & Ops",
          verificationNote: "All judges confirmed on calendar",
        },
        {
          phase: "day-of",
          dueRelative: "T-45 mins",
          task: "Verify registration QR scanner and distribute table numbers & power strips.",
          owner: "Check-in Lead",
          category: "Logistics",
          verificationNote: "100% tables powered & labeled",
        },
      ],
    };
  }
  return {
    key: "generic",
    defaultTitle: `${eventType} Execution Plan`,
    venueFallback: "Primary Event Venue",
    mainSessionTitle: "Opening Welcome & Core Program Block",
    secondarySessionTitle: "Interactive Showcase, Networking & Closing Remarks",
    cateringLabel: "Catering, Refreshments & Service Staff",
    programLabel: "AV Equipment, Staging & Guest Signage",
    checklistSpecific: [
      {
        phase: "pre-event",
        dueRelative: "T-14 days",
        task: "Lock vendor contracts, finalize floor plan, and circulate run-of-show to all team leads.",
        owner: "Event Coordinator",
        category: "Vendor Ops",
        verificationNote: "All vendor invoices and arrival windows confirmed",
      },
      {
        phase: "day-of",
        dueRelative: "T-60 mins",
        task: "Complete walkthrough of check-in desk, emergency exits, and AV test.",
        owner: "Floor Manager",
        category: "Safety & AV",
        verificationNote: "Walkthrough sign-off sheet completed",
      },
    ],
  };
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class DemoAgentProvider implements AgentProvider {
  readonly mode = "demo" as const;
  readonly modelName = "planarchy-deterministic-trio-v1";

  async planWithMastermind(brief: EventBriefInput): Promise<MastermindPlan> {
    await delay(140);
    const archetype = classifyArchetype(brief.eventType);
    const title = brief.eventTitle?.trim() || archetype.defaultTitle;
    const venue = brief.venueOrFormat?.trim() || archetype.venueFallback;

    return {
      eventTitle: title,
      strategySummary: `Coordinate ${brief.guestCount} guests at ${venue} on ${brief.eventDate} (${brief.startTime}–${brief.endTime}) within a strict ${formatCurrency(brief.budget, brief.currency)} ceiling, reserving 8%–10% contingency and enforcing 15-minute transition buffers.`,
      keyConstraints: [
        `Hard budget cap: ${formatCurrency(brief.budget, brief.currency)} including >=7% contingency reserve`,
        `Capacity & flow scaled for ${brief.guestCount} guests`,
        `Conflict-free schedule inside ${brief.startTime}–${brief.endTime} with setup/teardown buffers`,
        ...(brief.notes ? [`Special requirement: ${brief.notes}`] : []),
      ],
      steps: [
        {
          id: "step-schedule",
          domain: "schedule",
          title: "Architect conflict-free event timeline",
          instructions: `Build setup, check-in, core sessions, meals/breaks, and teardown blocks for ${brief.guestCount} guests within ${brief.startTime}–${brief.endTime}.`,
          targetCriteria: "Zero overlapping sessions and explicit setup/teardown buffers",
          assignedTo: "workhorse",
        },
        {
          id: "step-budget",
          domain: "budget",
          title: "Allocate itemized budget & reserve",
          instructions: `Split ${formatCurrency(brief.budget, brief.currency)} across venue, catering (${brief.guestCount} guests), production/AV, staffing, and contingency.`,
          targetCriteria: `Sum of line items + contingency <= ${formatCurrency(brief.budget, brief.currency)}`,
          assignedTo: "workhorse",
        },
        {
          id: "step-checklist",
          domain: "checklist",
          title: "Compile phase-gated execution checklist",
          instructions: `Create pre-event, day-of, and post-event tasks tailored to ${brief.eventType} with clear owners and verification gates.`,
          targetCriteria: "All 3 phases covered with guest-scale logistics",
          assignedTo: "workhorse",
        },
      ],
    };
  }

  async executeWithWorkhorse(params: {
    brief: EventBriefInput;
    mastermindPlan: MastermindPlan;
    round: number;
    previousDraft?: EventPlanDraft;
    reviewIssues?: AuditIssue[];
    onStepComplete?: StepCompletionCallback;
  }): Promise<EventPlanDraft> {
    const { brief, round, onStepComplete } = params;
    const archetype = classifyArchetype(brief.eventType);
    const venue = brief.venueOrFormat?.trim() || archetype.venueFallback;

    const startMin = timeToMinutes(brief.startTime);
    const endMin = timeToMinutes(brief.endTime);
    const span = Math.max(120, endMin - startMin);

    const setupStart = Math.max(0, startMin - 60);
    const checkinEnd = startMin + Math.round(span * 0.12);
    const mainStart = checkinEnd + 10;
    const mainEnd = startMin + Math.round(span * 0.48);
    const breakEnd = mainEnd + Math.max(25, Math.round(span * 0.12));
    const secStart = breakEnd + 10;
    const secEnd = endMin - 25;
    const closingStart = secEnd + 5;
    const teardownEnd = Math.min(23 * 60 + 50, endMin + 45);

    // Round 1 intentionally creates an instructive overlap + slight over-budget draft
    // so Devil's Advocate visibly catches real mistakes and sends work back for Round 2 fixes!
    const introduceInitialFlaws = round === 1;

    const schedule: ScheduleItem[] = [
      {
        id: "sch-1",
        startTime: minutesToTime(setupStart),
        endTime: minutesToTime(startMin),
        title: "Venue Setup & Vendor Load-In",
        description: `Stage setup, signage placement, and safety walkthrough at ${venue}.`,
        location: venue,
        owner: "Operations Lead",
        category: "setup",
      },
      {
        id: "sch-2",
        startTime: minutesToTime(startMin),
        endTime: minutesToTime(checkinEnd),
        title: `Guest Check-In & Welcome (${brief.guestCount} guests)`,
        description: `Open ${Math.max(2, Math.ceil(brief.guestCount / 60))} check-in lanes, badge/welcome pack distribution, and light refreshments.`,
        location: `${venue} Entrance`,
        owner: "Registration Team",
        category: "transition",
      },
      {
        id: "sch-3",
        startTime: minutesToTime(mainStart),
        endTime: minutesToTime(mainEnd),
        title: archetype.mainSessionTitle,
        description: `Primary programming block tailored for ${brief.eventType}.`,
        location: `${venue} Main Hall`,
        owner: "Program Lead",
        category: "main",
      },
      {
        id: "sch-4",
        startTime: minutesToTime(mainEnd),
        endTime: minutesToTime(breakEnd),
        title: "Refreshments & Networking Break",
        description: `Catering service scaled for ${brief.guestCount} attendees with dietary stations clearly labeled.`,
        location: `${venue} Dining Zone`,
        owner: "Hospitality Lead",
        category: "break",
      },
      {
        id: "sch-5",
        startTime: introduceInitialFlaws
          ? minutesToTime(mainEnd + 10) // Intentional overlap with sch-4/transition clash in Round 1!
          : minutesToTime(secStart),
        endTime: minutesToTime(secEnd),
        title: archetype.secondarySessionTitle,
        description: `Second featured programming block and interactive audience engagement.`,
        location: introduceInitialFlaws ? `${venue} Dining Zone` : `${venue} Main Hall`,
        owner: introduceInitialFlaws ? "Hospitality Lead" : "Program Lead",
        category: "main",
      },
      {
        id: "sch-6",
        startTime: minutesToTime(closingStart),
        endTime: minutesToTime(endMin),
        title: "Closing Remarks & Feedback Collection",
        description: "Thank-you notes, key takeaways, and QR feedback survey.",
        location: `${venue} Main Hall`,
        owner: "Event Host",
        category: "main",
      },
      ...(introduceInitialFlaws
        ? [] // Intentionally omit teardown in Round 1 for Devil's Advocate to catch
        : [
            {
              id: "sch-7",
              startTime: minutesToTime(endMin),
              endTime: minutesToTime(teardownEnd),
              title: "Teardown, Equipment Strike & Venue Handover",
              description: "Pack AV gear, clear waste, settle final vendor sign-offs, and inspect venue.",
              location: venue,
              owner: "Operations Lead",
              category: "teardown" as const,
            },
          ]),
    ];

    await delay(120);
    onStepComplete?.({
      stepId: "step-schedule",
      domain: "schedule",
      title: "Architect conflict-free event timeline",
    });

    const total = brief.budget;
    const reserve = Math.round(total * 0.08);
    const cateringShare = introduceInitialFlaws ? 0.44 : 0.34;
    const venueShare = 0.24;
    const prodShare = 0.18;
    const staffingShare = 0.10;
    const commsShare = 0.06;

    const items: BudgetItem[] = [
      {
        id: "bud-1",
        category: "Venue & Facilities",
        item: `${venue} rental, seating & power`,
        amount: Math.round(total * venueShare),
        rationale: `Accommodates ${brief.guestCount} guests with staging and check-in foyer.`,
        priority: "essential",
      },
      {
        id: "bud-2",
        category: "Catering & Hospitality",
        item: archetype.cateringLabel,
        amount: Math.round(total * cateringShare),
        rationale: `Approx. ${formatCurrency((total * cateringShare) / brief.guestCount, brief.currency)} per guest for ${brief.guestCount} guests.`,
        priority: "essential",
      },
      {
        id: "bud-3",
        category: "Production & Experience",
        item: archetype.programLabel,
        amount: Math.round(total * prodShare),
        rationale: "Core audio/visual, decor, signage, and session materials.",
        priority: "essential",
      },
      {
        id: "bud-4",
        category: "Staffing & Logistics",
        item: "Check-in coordinators, floor ushers & cleanup crew",
        amount: Math.round(total * staffingShare),
        rationale: `Ensures smooth flow and safety for ${brief.guestCount} attendees.`,
        priority: "recommended",
      },
      {
        id: "bud-5",
        category: "Marketing & Print",
        item: "Badges, wayfinding signage & digital invites",
        amount: Math.round(total * commsShare),
        rationale: "Reduces arrival confusion and supports post-event feedback.",
        priority: "recommended",
      },
    ];

    // Ensure exact sum <= brief.budget in Round 2+
    if (!introduceInitialFlaws) {
      const currentSum = items.reduce((acc, it) => acc + it.amount, 0) + reserve;
      const diff = total - currentSum;
      if (diff !== 0 && items[0]) {
        items[0].amount = Math.max(0, items[0].amount + diff);
      }
    }

    await delay(120);
    onStepComplete?.({
      stepId: "step-budget",
      domain: "budget",
      title: "Allocate itemized budget & reserve",
    });

    const checklist: ChecklistItem[] = [
      {
        id: "chk-1",
        phase: "pre-event",
        dueRelative: "T-21 days",
        task: `Confirm ${venue} booking and capacity compliance for ${brief.guestCount} guests.`,
        owner: "Event Lead",
        priority: "high",
        category: "Venue",
        completed: false,
        verificationNote: "Signed venue confirmation on file",
      },
      {
        id: "chk-2",
        phase: "pre-event",
        dueRelative: "T-14 days",
        task: `Send invitations/RSVPs with date (${brief.eventDate}), timings, and dietary preference form.`,
        owner: "Communications Lead",
        priority: "high",
        category: "Guests",
        completed: false,
        verificationNote: "RSVP tracker live with reminders scheduled",
      },
      ...archetype.checklistSpecific.map((item, idx) => ({
        id: `chk-spec-${idx + 1}`,
        phase: item.phase,
        dueRelative: item.dueRelative,
        task: item.task,
        owner: item.owner,
        priority: "high" as const,
        category: item.category,
        completed: false,
        verificationNote: item.verificationNote,
      })),
      {
        id: "chk-3",
        phase: "pre-event",
        dueRelative: "T-3 days",
        task: `Lock final headcount (${brief.guestCount}) with caterer and print check-in roster / QR list.`,
        owner: "Hospitality Lead",
        priority: "high",
        category: "Catering",
        completed: false,
        verificationNote: "Final BEO signed and paid deposit verified",
      },
      {
        id: "chk-4",
        phase: "day-of",
        dueRelative: "T-30 mins",
        task: "Brief volunteers/ushers on emergency exits, first-aid kit location, and queue flow.",
        owner: "Operations Lead",
        priority: "high",
        category: "Safety & Check-in",
        completed: false,
        verificationNote: "All leads active on group radio/chat",
      },
      {
        id: "chk-5",
        phase: "day-of",
        dueRelative: "Event Start",
        task: "Open guest registration desk and monitor entry throughput for bottlenecks.",
        owner: "Registration Team",
        priority: "medium",
        category: "Check-in",
        completed: false,
        verificationNote: "Wait time kept under 3 minutes",
      },
      ...(introduceInitialFlaws
        ? [] // Omit post-event in Round 1 so deterministic + DA audit catches it!
        : [
            {
              id: "chk-6",
              phase: "post-event" as const,
              dueRelative: "T+1 day",
              task: "Reconcile actual receipts against budget, release vendor balances, and send thank-you + feedback recap.",
              owner: "Finance & Event Lead",
              priority: "medium" as const,
              category: "Wrap-Up",
              completed: false,
              verificationNote: "Final spend ledger closed within contingency cap",
            },
          ]),
    ];

    await delay(120);
    onStepComplete?.({
      stepId: "step-checklist",
      domain: "checklist",
      title: "Compile phase-gated execution checklist",
    });

    return {
      schedule,
      budget: {
        contingencyReserve: reserve,
        items,
      },
      checklist,
    };
  }

  async auditWithDevilsAdvocate(params: {
    brief: EventBriefInput;
    draft: EventPlanDraft;
    round: number;
    deterministicIssues: AuditIssue[];
  }): Promise<DevilsAdvocateReview> {
    await delay(140);
    const { deterministicIssues, round, brief } = params;

    if (round === 1 || deterministicIssues.some((i) => i.severity !== "minor")) {
      return {
        verdict: "needs_revision",
        confidenceScore: 54,
        summary: `Round ${round} audit uncovered ${deterministicIssues.length} concrete risk(s) across budget ceilings, schedule transitions, and post-event wrap-up. Sending back to Mastermind & Workhorse for targeted fixes.`,
        strengths: [
          `Core structure fits ${brief.eventType} for ${brief.guestCount} guests.`,
          "Pre-event preparation includes dietary and vendor verification gates.",
        ],
        issues: [
          {
            id: `da-r${round}-1`,
            severity: "major",
            domain: "cross-domain",
            title: "Verify transition buffer & single-owner bottlenecks",
            description:
              "When Hospitality Lead owns both break catering and the immediately following session in the same dining zone, setup delays cascade into the main program.",
            affectedIds: ["sch-4", "sch-5"],
            requiredFix:
              "Separate the Dining Zone break from Main Hall programming with a 10-minute transition and distinct session owner.",
            source: "ai",
          },
        ],
      };
    }

    return {
      verdict: "approved",
      confidenceScore: 95,
      summary: `All deterministic and operational checks passed in Round ${round}. Budget totals stay strictly inside ${formatCurrency(brief.budget, brief.currency)} with an 8% contingency reserve, schedule intervals are clash-free, and all event phases are covered.`,
      strengths: [
        "Budget sums reconcile cleanly within ceiling with protected contingency.",
        "Schedule includes explicit setup, transition buffers, and venue teardown.",
        `Check-in and safety logistics scaled appropriately for ${brief.guestCount} guests.`,
      ],
      issues: [],
    };
  }
}
