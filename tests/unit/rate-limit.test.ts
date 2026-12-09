// @vitest-environment node
import { describe, expect, it } from "vitest";
import { SlidingWindowRateLimiter } from "@/lib/security/rate-limit";

describe("SlidingWindowRateLimiter", () => {
  it("allows up to maxRequests and blocks subsequent calls until window expires", () => {
    const limiter = new SlidingWindowRateLimiter({
      maxRequests: 2,
      windowMs: 1000,
    });

    expect(limiter.check("ip-1", 100).allowed).toBe(true);
    expect(limiter.check("ip-1", 200).allowed).toBe(true);

    const blocked = limiter.check("ip-1", 300);
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);

    // After window slides past t=100
    expect(limiter.check("ip-1", 1200).allowed).toBe(true);
  });
});
