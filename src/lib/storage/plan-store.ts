import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { type SavedEventPlan } from "@/lib/schemas/event-plan";
import { isValidPlanId } from "@/lib/security/sanitize";

const MAX_STORED_PLANS = 50;

export interface PlanSummary {
  id: string;
  title: string;
  eventType: string;
  eventDate: string;
  budget: number;
  currency: SavedEventPlan["brief"]["currency"];
  guestCount: number;
  modeUsed: "gemini" | "demo";
  roundsCompleted: number;
  issuesResolved: number;
  createdAt: string;
}

export class FilePlanStore {
  private readonly customDir?: string;
  private resolvedFilePath: string | null = null;
  private writeQueue: Promise<void> = Promise.resolve();

  constructor(customDir?: string) {
    this.customDir = customDir;
  }

  private async getStoreFilePath(): Promise<string> {
    if (this.resolvedFilePath) return this.resolvedFilePath;

    const candidates = [
      this.customDir,
      process.env.PLANARCHY_STORAGE_DIR,
      path.join(process.cwd(), "data"),
      path.join(os.tmpdir(), "planarchy-data"),
    ].filter((dir): dir is string => Boolean(dir && dir.trim()));

    for (const dir of candidates) {
      try {
        await fs.mkdir(dir, { recursive: true });
        const testFile = path.join(dir, ".write-test");
        await fs.writeFile(testFile, "", "utf8");
        await fs.unlink(testFile);
        this.resolvedFilePath = path.join(dir, "plans.json");
        return this.resolvedFilePath;
      } catch {
        continue;
      }
    }

    throw new Error("Unable to initialize writable storage directory.");
  }

  private async readAllUnsafe(): Promise<SavedEventPlan[]> {
    const filePath = await this.getStoreFilePath();
    try {
      const raw = await fs.readFile(filePath, "utf8");
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as SavedEventPlan[]) : [];
    } catch (err) {
      const code = (err as NodeJS.ErrnoException)?.code;
      if (code === "ENOENT") return [];
      return [];
    }
  }

  private async writeAllUnsafe(plans: SavedEventPlan[]): Promise<void> {
    const filePath = await this.getStoreFilePath();
    const trimmed = plans.slice(0, MAX_STORED_PLANS);
    await fs.writeFile(filePath, JSON.stringify(trimmed, null, 2), "utf8");
  }

  private enqueue<T>(fn: () => Promise<T>): Promise<T> {
    const run = this.writeQueue.then(fn, fn);
    this.writeQueue = run.then(
      () => undefined,
      () => undefined
    );
    return run;
  }

  async savePlan(plan: SavedEventPlan): Promise<SavedEventPlan> {
    if (!isValidPlanId(plan.id)) {
      throw new Error("Invalid plan identifier.");
    }
    return this.enqueue(async () => {
      const existing = await this.readAllUnsafe();
      const filtered = existing.filter((p) => p.id !== plan.id);
      const updated = [plan, ...filtered];
      await this.writeAllUnsafe(updated);
      return plan;
    });
  }

  async getPlan(id: string): Promise<SavedEventPlan | null> {
    if (!isValidPlanId(id)) return null;
    const plans = await this.readAllUnsafe();
    return plans.find((p) => p.id === id) ?? null;
  }

  async listSummaries(limit = 20): Promise<PlanSummary[]> {
    const plans = await this.readAllUnsafe();
    return plans.slice(0, limit).map((p) => ({
      id: p.id,
      title: p.mastermindPlan.eventTitle,
      eventType: p.brief.eventType,
      eventDate: p.brief.eventDate,
      budget: p.brief.budget,
      currency: p.brief.currency,
      guestCount: p.brief.guestCount,
      modeUsed: p.modeUsed,
      roundsCompleted: p.metrics.roundsCompleted,
      issuesResolved: p.metrics.issuesResolved,
      createdAt: p.createdAt,
    }));
  }

  async toggleChecklistItem(
    planId: string,
    itemId: string,
    completed: boolean
  ): Promise<SavedEventPlan | null> {
    if (!isValidPlanId(planId)) return null;
    return this.enqueue(async () => {
      const plans = await this.readAllUnsafe();
      const idx = plans.findIndex((p) => p.id === planId);
      if (idx === -1) return null;

      const target = plans[idx];
      let found = false;
      const updatedChecklist = target.finalDraft.checklist.map((item) => {
        if (item.id === itemId) {
          found = true;
          return { ...item, completed };
        }
        return item;
      });
      if (!found) return null;

      const updatedPlan: SavedEventPlan = {
        ...target,
        updatedAt: new Date().toISOString(),
        finalDraft: {
          ...target.finalDraft,
          checklist: updatedChecklist,
        },
      };
      plans[idx] = updatedPlan;
      await this.writeAllUnsafe(plans);
      return updatedPlan;
    });
  }

  async deletePlan(id: string): Promise<boolean> {
    if (!isValidPlanId(id)) return false;
    return this.enqueue(async () => {
      const plans = await this.readAllUnsafe();
      const filtered = plans.filter((p) => p.id !== id);
      if (filtered.length === plans.length) return false;
      await this.writeAllUnsafe(filtered);
      return true;
    });
  }
}

export const planStore = new FilePlanStore();

export { decodeShareToken, encodeShareToken } from "@/lib/storage/share-token";
