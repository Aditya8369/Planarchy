// @vitest-environment node
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { NextRequest } from "next/server";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { GET as healthGet } from "@/app/api/health/route";
import { POST as planPost } from "@/app/api/plan/route";
import { GET as plansGet } from "@/app/api/plans/route";
import {
  DELETE as planByIdDelete,
  GET as planByIdGet,
  PATCH as planByIdPatch,
} from "@/app/api/plans/[id]/route";
import { type StreamAgentEvent } from "@/lib/schemas/event-plan";

describe("API Route Handlers integration", () => {
  let tempStorageDir = "";
  const originalStorageEnv = process.env.PLANARCHY_STORAGE_DIR;

  beforeAll(async () => {
    tempStorageDir = await fs.mkdtemp(
      path.join(os.tmpdir(), "planarchy-api-int-")
    );
    process.env.PLANARCHY_STORAGE_DIR = tempStorageDir;
  });

  afterAll(async () => {
    if (originalStorageEnv === undefined) {
      delete process.env.PLANARCHY_STORAGE_DIR;
    } else {
      process.env.PLANARCHY_STORAGE_DIR = originalStorageEnv;
    }
    if (tempStorageDir) {
      await fs.rm(tempStorageDir, { recursive: true, force: true });
    }
  });

  it("GET /api/health returns service readiness without exposing keys", async () => {
    const req = new NextRequest("http://localhost:3000/api/health", {
      headers: { host: "localhost:3000" },
    });
    const res = await healthGet(req);
    expect(res.status).toBe(200);
    const data = (await res.json()) as {
      status: string;
      serverGeminiConfigured: boolean;
      defaultModel: string;
    };
    expect(data.status).toBe("ok");
    expect(typeof data.serverGeminiConfigured).toBe("boolean");
    expect(data.defaultModel.length).toBeGreaterThan(0);
  });

  it("POST /api/plan rejects malformed JSON and invalid briefs with 400", async () => {
    const badJsonReq = new NextRequest("http://localhost:3000/api/plan", {
      method: "POST",
      headers: { "content-type": "application/json", "x-real-ip": "10.0.0.1" },
      body: "{bad-json",
    });
    const badJsonRes = await planPost(badJsonReq);
    expect(badJsonRes.status).toBe(400);

    const invalidBriefReq = new NextRequest("http://localhost:3000/api/plan", {
      method: "POST",
      headers: { "content-type": "application/json", "x-real-ip": "10.0.0.2" },
      body: JSON.stringify({ eventType: "A", budget: -5, guestCount: 0 }),
    });
    const invalidRes = await planPost(invalidBriefReq);
    expect(invalidRes.status).toBe(400);
  });

  it("runs POST /api/plan SSE -> GET /api/plans -> GET/PATCH/DELETE /api/plans/[id]", async () => {
    const planReq = new NextRequest("http://localhost:3000/api/plan", {
      method: "POST",
      headers: { "content-type": "application/json", "x-real-ip": "10.0.0.3" },
      body: JSON.stringify({
        eventType: "Tech Workshop",
        eventDate: "2026-12-28",
        startTime: "10:00",
        endTime: "16:00",
        budget: 1800,
        currency: "USD",
        guestCount: 60,
        executionMode: "demo",
      }),
    });

    const sseRes = await planPost(planReq);
    expect(sseRes.status).toBe(200);
    expect(sseRes.headers.get("content-type")).toContain("text/event-stream");

    const rawText = await sseRes.text();
    const events = rawText
      .split("\n\n")
      .filter((block) => block.startsWith("data: "))
      .map((block) => JSON.parse(block.slice(6)) as StreamAgentEvent);

    const completed = events.find((e) => e.type === "plan_completed");
    expect(completed?.type).toBe("plan_completed");
    if (!completed || completed.type !== "plan_completed") return;

    const planId = completed.plan.id;
    const firstTaskId = completed.plan.finalDraft.checklist[0].id;

    // List plans
    const listRes = await plansGet(
      new NextRequest("http://localhost:3000/api/plans")
    );
    expect(listRes.status).toBe(200);
    const listJson = (await listRes.json()) as { plans: Array<{ id: string }> };
    expect(listJson.plans.some((p) => p.id === planId)).toBe(true);

    // Get plan by ID + reject invalid ID
    const badIdRes = await planByIdGet(
      new NextRequest("http://localhost:3000/api/plans/bad!"),
      { params: Promise.resolve({ id: "bad!" }) }
    );
    expect(badIdRes.status).toBe(400);

    const getRes = await planByIdGet(
      new NextRequest(`http://localhost:3000/api/plans/${planId}`),
      { params: Promise.resolve({ id: planId }) }
    );
    expect(getRes.status).toBe(200);

    // Patch checklist item
    const patchRes = await planByIdPatch(
      new NextRequest(`http://localhost:3000/api/plans/${planId}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ itemId: firstTaskId, completed: true }),
      }),
      { params: Promise.resolve({ id: planId }) }
    );
    expect(patchRes.status).toBe(200);
    const patched = (await patchRes.json()) as {
      plan: { finalDraft: { checklist: Array<{ completed: boolean }> } };
    };
    expect(patched.plan.finalDraft.checklist[0].completed).toBe(true);

    // Delete plan + confirm 404 afterwards
    const delRes = await planByIdDelete(
      new NextRequest(`http://localhost:3000/api/plans/${planId}`, {
        method: "DELETE",
      }),
      { params: Promise.resolve({ id: planId }) }
    );
    expect(delRes.status).toBe(200);

    const notFoundRes = await planByIdGet(
      new NextRequest(`http://localhost:3000/api/plans/${planId}`),
      { params: Promise.resolve({ id: planId }) }
    );
    expect(notFoundRes.status).toBe(404);
  });

  it("enforces rate limiting with HTTP 429 and Retry-After header", async () => {
    const ip = "198.51.100.77";
    let lastStatus = 200;
    let retryAfter: string | null = null;

    for (let i = 0; i < 13; i++) {
      const req = new NextRequest("http://localhost:3000/api/plan", {
        method: "POST",
        headers: { "content-type": "application/json", "x-forwarded-for": ip },
        body: "{bad",
      });
      const res = await planPost(req);
      lastStatus = res.status;
      retryAfter = res.headers.get("retry-after");
    }

    expect(lastStatus).toBe(429);
    expect(Number(retryAfter)).toBeGreaterThanOrEqual(1);
  });
});
