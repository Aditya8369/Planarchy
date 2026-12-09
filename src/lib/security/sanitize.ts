const CONTROL_CHARS_REGEX = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;
const PLAN_ID_REGEX = /^[a-zA-Z0-9_-]{6,64}$/;

export function sanitizeText(input: string): string {
  return input.replace(CONTROL_CHARS_REGEX, "").trim();
}

export function isValidPlanId(id: string): boolean {
  return PLAN_ID_REGEX.test(id);
}

export function extractByokGeminiKey(rawHeader: string | null): string | undefined {
  if (!rawHeader) return undefined;
  const trimmed = sanitizeText(rawHeader);
  if (trimmed.length < 20 || trimmed.length > 200) {
    return undefined;
  }
  if (!/^[A-Za-z0-9_\-]+$/.test(trimmed)) {
    return undefined;
  }
  return trimmed;
}

export function maskSecret(value: string): string {
  if (value.length <= 8) return "********";
  return `${value.slice(0, 4)}...${value.slice(-4)}`;
}

export function redactPotentialSecrets(message: string): string {
  return message
    .replace(/AIza[0-9A-Za-z\-_]{20,}/g, "[REDACTED_API_KEY]")
    .replace(/Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, "Bearer [REDACTED]");
}

export function extractJsonString(raw: string): string {
  const trimmed = raw.trim();
  const fencedMatch = /```(?:json)?\s*([\s\S]*?)```/i.exec(trimmed);
  if (fencedMatch?.[1]) {
    return fencedMatch[1].trim();
  }
  const firstBrace = trimmed.indexOf("{");
  const lastBrace = trimmed.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return trimmed;
}
