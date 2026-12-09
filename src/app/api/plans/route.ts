import { NextRequest, NextResponse } from "next/server";
import { planStore } from "@/lib/storage/plan-store";

export async function GET(request: NextRequest) {
  void request.headers.get("host");
  const plans = await planStore.listSummaries(20);
  return NextResponse.json({ plans });
}
