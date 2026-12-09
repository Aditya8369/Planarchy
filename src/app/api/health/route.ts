import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  // Touch request headers so Next.js 16 Cache Components treats health check as runtime data
  void request.headers.get("host");
  const serverGeminiConfigured = Boolean(process.env.GEMINI_API_KEY?.trim());
  return NextResponse.json({
    status: "ok",
    serverGeminiConfigured,
    defaultModel: process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash",
  });
}
