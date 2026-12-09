interface RateLimitBucket {
  timestamps: number[];
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAtMs: number;
}

export class SlidingWindowRateLimiter {
  private readonly buckets = new Map<string, RateLimitBucket>();
  private readonly maxRequests: number;
  private readonly windowMs: number;
  private readonly maxBuckets: number;

  constructor(options?: {
    maxRequests?: number;
    windowMs?: number;
    maxBuckets?: number;
  }) {
    this.maxRequests = options?.maxRequests ?? 15;
    this.windowMs = options?.windowMs ?? 60_000;
    this.maxBuckets = options?.maxBuckets ?? 2_000;
  }

  check(key: string, now = Date.now()): RateLimitResult {
    this.pruneIfNeeded(now);

    const cutoff = now - this.windowMs;
    const bucket = this.buckets.get(key) ?? { timestamps: [] };
    bucket.timestamps = bucket.timestamps.filter((ts) => ts > cutoff);

    if (bucket.timestamps.length >= this.maxRequests) {
      const oldest = bucket.timestamps[0] ?? now;
      this.buckets.set(key, bucket);
      return {
        allowed: false,
        remaining: 0,
        resetAtMs: oldest + this.windowMs,
      };
    }

    bucket.timestamps.push(now);
    this.buckets.set(key, bucket);

    return {
      allowed: true,
      remaining: Math.max(0, this.maxRequests - bucket.timestamps.length),
      resetAtMs: now + this.windowMs,
    };
  }

  private pruneIfNeeded(now: number): void {
    if (this.buckets.size < this.maxBuckets) return;
    const cutoff = now - this.windowMs;
    for (const [k, bucket] of this.buckets.entries()) {
      const active = bucket.timestamps.filter((ts) => ts > cutoff);
      if (active.length === 0) {
        this.buckets.delete(k);
      } else {
        bucket.timestamps = active;
      }
    }
  }
}

export const planGenerationLimiter = new SlidingWindowRateLimiter({
  maxRequests: 12,
  windowMs: 60_000,
});

export function getClientKeyFromHeaders(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return headers.get("x-real-ip")?.trim() || "local-client";
}
