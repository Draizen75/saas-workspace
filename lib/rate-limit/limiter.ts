import { TooManyRequestsError } from "@/lib/errors/app-error";

interface RateLimitOptions {
  key: string;
  limit: number;
  windowMs: number;
}

const localStore = new Map<string, { count: number; resetAt: number }>();

/**
 * Enforces a sliding-window rate limit.
 * Uses Upstash Redis REST API when `UPSTASH_REDIS_REST_URL` and
 * `UPSTASH_REDIS_REST_TOKEN` are configured (recommended for multi-instance
 * serverless deployments like Vercel), and falls back to an in-memory map for
 * local/single-instance development.
 */
export async function enforceRateLimit({
  key,
  limit,
  windowMs,
}: RateLimitOptions): Promise<void> {
  const redisUrl = process.env.UPSTASH_REDIS_REST_URL;
  const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN;

  if (redisUrl && redisToken) {
    try {
      const windowSec = Math.max(1, Math.ceil(windowMs / 1000));
      const res = await fetch(`${redisUrl}/pipeline`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${redisToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify([
          ["INCR", `rl:${key}`],
          ["EXPIRE", `rl:${key}`, windowSec, "NX"],
        ]),
      });

      if (res.ok) {
        const results = (await res.json()) as Array<{ result?: number }>;
        const count = Number(results[0]?.result ?? 0);
        if (count > limit) {
          throw new TooManyRequestsError(
            "Too many requests. Please wait a moment and try again."
          );
        }
        return;
      }
    } catch (error) {
      if (error instanceof TooManyRequestsError) {
        throw error;
      }
      // Fall through to local fallback if Redis is temporarily unreachable
    }
  }

  const now = Date.now();
  const existing = localStore.get(key);
  if (!existing || existing.resetAt <= now) {
    localStore.set(key, { count: 1, resetAt: now + windowMs });
    return;
  }

  existing.count += 1;
  if (existing.count > limit) {
    throw new TooManyRequestsError(
      "Too many requests. Please wait a moment and try again."
    );
  }
}
