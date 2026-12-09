import { type SavedEventPlan } from "@/lib/schemas/event-plan";

export function encodeShareToken(plan: SavedEventPlan): string {
  const compact = JSON.stringify(plan);
  if (typeof Buffer !== "undefined") {
    return Buffer.from(compact, "utf8").toString("base64url");
  }
  const bytes = new TextEncoder().encode(compact);
  let binary = "";
  for (const b of bytes) {
    binary += String.fromCharCode(b);
  }
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

export function decodeShareToken(token: string): SavedEventPlan | null {
  try {
    let json: string;
    if (typeof Buffer !== "undefined") {
      json = Buffer.from(token, "base64url").toString("utf8");
    } else {
      const padded = token.replace(/-/g, "+").replace(/_/g, "/");
      const binary = atob(padded);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      json = new TextDecoder().decode(bytes);
    }
    const parsed = JSON.parse(json) as SavedEventPlan;
    if (!parsed || !parsed.id || !parsed.brief || !parsed.finalDraft) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}
