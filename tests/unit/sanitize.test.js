// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  extractByokGeminiKey,
  extractJsonString,
  isValidPlanId,
  maskSecret,
  redactPotentialSecrets,
  sanitizeText,
} from "@/lib/security/sanitize";

describe("security sanitize helpers", () => {
  it("strips control characters while preserving normal text", () => {
    expect(sanitizeText("  College\u0000 Fest\u0007  ")).toBe("College Fest");
  });

  it("validates plan IDs strictly against traversal", () => {
    expect(isValidPlanId("plan_abc123")).toBe(true);
    expect(isValidPlanId("short")).toBe(false);
    expect(isValidPlanId("../secret")).toBe(false);
    expect(isValidPlanId("plan/nested")).toBe(false);
  });

  it("validates BYOK Gemini keys and redacts secrets", () => {
    expect(extractByokGeminiKey(null)).toBeUndefined();
    expect(extractByokGeminiKey("short")).toBeUndefined();
    expect(extractByokGeminiKey("invalid key with spaces!!")).toBeUndefined();

    const fakeKey = "AIzaSyD-1234567890abcdefghij";
    expect(extractByokGeminiKey(fakeKey)).toBe(fakeKey);
    expect(maskSecret(fakeKey)).toBe("AIza...ghij");
    expect(
      redactPotentialSecrets(`Request failed for key ${fakeKey} with Bearer tok_12345`)
    ).toBe("Request failed for key [REDACTED_API_KEY] with Bearer [REDACTED]");
  });

  it("extracts JSON from markdown code fences or surrounding prose", () => {
    expect(extractJsonString('```json\n{"ok":true}\n```')).toBe('{"ok":true}');
    expect(extractJsonString('Here is output: {"a":1} thanks')).toBe('{"a":1}');
  });
});
