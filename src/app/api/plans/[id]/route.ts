import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { isValidPlanId } from "@/lib/security/sanitize";
import { planStore } from "@/lib/storage/plan-store";

const PatchChecklistSchema = z.object({
  itemId: z.string().trim().min(1).max(60),
  completed: z.boolean(),
});

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!isValidPlanId(id)) {
    return NextResponse.json({ error: "Invalid plan ID." }, { status: 400 });
  }

  const plan = await planStore.getPlan(id);
  if (!plan) {
    return NextResponse.json({ error: "Plan not found." }, { status: 404 });
  }

  return NextResponse.json({ plan });
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!isValidPlanId(id)) {
    return NextResponse.json({ error: "Invalid plan ID." }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = PatchChecklistSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid checklist update payload." },
      { status: 400 }
    );
  }

  const updated = await planStore.toggleChecklistItem(
    id,
    parsed.data.itemId,
    parsed.data.completed
  );
  if (!updated) {
    return NextResponse.json(
      { error: "Plan or checklist item not found." },
      { status: 404 }
    );
  }

  return NextResponse.json({ plan: updated });
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!isValidPlanId(id)) {
    return NextResponse.json({ error: "Invalid plan ID." }, { status: 400 });
  }

  const deleted = await planStore.deletePlan(id);
  if (!deleted) {
    return NextResponse.json({ error: "Plan not found." }, { status: 404 });
  }

  return NextResponse.json({ deleted: true });
}
