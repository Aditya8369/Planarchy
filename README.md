# Planarchy — The Agent Trio (AI Event Planner)

Planarchy is an AI Event Planner built with **Next.js (App Router, TypeScript, Tailwind CSS)** and **Google Gemini** where three specialized agents collaborate to produce a verified, ready-to-use event plan from four inputs (**event type**, **date**, **budget**, and **number of guests**):

1. **Mastermind (Strategist & Coordinator):** Decomposes the event brief into concrete work packages across schedule, budget, and checklist domains with explicit constraints.
2. **Workhorse (Executor & Patch Builder):** Executes each assigned step in parallel during initial drafting and applies targeted repairs when issues are flagged.
3. **Devil's Advocate (Auditor & Risk Critic):** Combines **deterministic validation** (budget ceiling math, time-interval overlap detection, setup/teardown buffers, checklist phase coverage, guest-scale logistics) with adversarial AI critique, rejecting flawed drafts and sending exact revision tickets back to Mastermind & Workhorse until approved.

## Key Capabilities

- **Live Streaming War Room (SSE):** Real-time updates from `POST /api/plan` showing Mastermind step assignments, Workhorse completions, Devil's Advocate rejections, and round-by-round fixes.
- **Deterministic + AI Guardrails:** Never relies on LLM math alone — budget sums, contingency floors (>= 5%), and schedule overlaps are checked deterministically before sign-off.
- **Dual Execution Modes:** Runs live via server `GEMINI_API_KEY` (or optional session-only BYOK key) and includes a **Smart Deterministic Demo Simulation** so the full Agent Trio rejection-and-fix loop works out of the box with zero configuration.
- **Multi-Currency & Interactive Deliverables:** Supports `USD`, `INR`, `EUR`, and `GBP`, interactive checklist tracking (`PATCH /api/plans/[id]`), shareable URLs (`/plans/[id]?share=...`), and exports to **Markdown**, **CSV** (formula-injection safe), **JSON**, and **Print / PDF**.
- **Security & Accessibility:** Strict Zod input/output validation, sliding-window rate limiting, CSP + security headers, path-traversal-safe plan IDs, and WCAG 2.1 AA landmarks, live regions, and keyboard-navigable WAI-ARIA tabs.

## Getting Started

1. Install dependencies:
   ```bash
   pnpm install
   ```
2. Configure environment variables:
   ```bash
   cp .env.example .env.local
   ```
   Add `GEMINI_API_KEY=...` in `.env.local` for live Google Gemini inference (optional; Demo mode works without a key).
3. Run locally:
   ```bash
   pnpm dev
   ```

## Quality Checks

```bash
pnpm typecheck
pnpm lint
pnpm test
pnpm build
```

## Deploying to Vercel

1. Push the repository to GitHub and import into Vercel.
2. Set `GEMINI_API_KEY` (and optionally `GEMINI_MODEL=gemini-2.5-flash`) in Vercel Environment Variables.
3. `vercel.json` configures `maxDuration: 60` on `/api/plan` for multi-round agent streaming. Shareable links include a self-contained `?share=` fallback alongside server-side persistence.
