// @vitest-environment node
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { runAgentTrio } from "@/lib/agents/orchestrator";
import {
  decodeShareToken,
  encodeShareToken,
  FilePlanStore,
} from "@/lib/storage/plan-store";

describe("FilePlanStore and share tokens", () => {
  const tempDirs: string[] = [];

  afterEach(async () => {
    for (const dir of tempDirs) {
      await fs.rm(dir, { recursive: true, force: true });
    }
    tempDirs.length = 0;
  });

  it("saves, reads, toggles checklist items, and deletes plans safely", async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "planarchy-store-"));
    tempDirs.push(tmpDir);
    const store = new FilePlanStore(tmpDir);

    const plan = await runAgentTrio({
      eventType: "Workshop",
      eventTitle: "",
      eventDate: "2026-12-28",
      startTime: "10:00",
      endTime: "16:00",
      budget: 1500,
      currency: "USD",
      guestCount: 40,
      venueOrFormat: "Room 101",
      notes: "",
      executionMode: "demo",
    });

    await store.savePlan(plan);
    const loaded = await store.getPlan(plan.id);
    expect(loaded?.id).toBe(plan.id);

    const summaries = await store.listSummaries();
    expect(summaries).toHaveLength(1);
    expect(summaries[0].id).toBe(plan.id);

    const firstTaskId = plan.finalDraft.checklist[0].id;
    const toggled = await store.toggleChecklistItem(plan.id, firstTaskId, true);
    expect(toggled?.finalDraft.checklist[0].completed).toBe(true);

    expect(await store.getPlan("../../etc/passwd")).toBeNull();
    expect(await store.deletePlan(plan.id)).toBe(true);
    expect(await store.getPlan(plan.id)).toBeNull();
  });

  it("round-trips share tokens accurately", async () => {
    const plan = await runAgentTrio({
      eventType: "Birthday Party",
      eventTitle: "",
      eventDate: "2026-12-30",
      startTime: "18:00",
      endTime: "22:00",
      budget: 900,
      currency: "EUR",
      guestCount: 30,
      venueOrFormat: "",
      notes: "",
      executionMode: "demo",
    });

    const token = encodeShareToken(plan);
    const decoded = decodeShareToken(token);
    expect(decoded?.id).toBe(plan.id);
    expect(decoded?.mastermindPlan.eventTitle).toBe(plan.mastermindPlan.eventTitle);
    expect(decodeShareToken("corrupted-!@#")).toBeNull();
  });
});
