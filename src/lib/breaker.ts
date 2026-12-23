// Circuit breaker for the Gemini call behind /api/fde-sim (ADR 0019).
//
// Closed: calls go through. After TRIP_AFTER provider failures in a row it
// opens, and for OPEN_MS every run skips the model and the visitor is told at
// once instead of waiting out a call that will fail. Then one run is let
// through as a probe: it closes the breaker or opens it again.
//
// The state is in Redis because each function instance sees only its own share
// of the traffic. Like the rate limiter, it fails open: with no store, or a
// broken one, every call goes through.

import type { Redis } from "@upstash/redis";
import type { SimFailure } from "./fde-metrics";

export const TRIP_AFTER = 5;
export const OPEN_MS = 60_000;

/** Failures older than this do not count towards "in a row". */
const STREAK_SECONDS = 600;
/** Longer than a run can take (maxDuration 60s), so there is only ever one probe. */
const PROBE_SECONDS = 70;

export const breakerKeys = {
  streak: "breaker:gemini:streak",
  /** Epoch ms until which calls are skipped. Outlives that moment, which is what marks "half-open". */
  openUntil: "breaker:gemini:open-until",
  probe: "breaker:gemini:probe",
};

/** The provider's fault. A bad answer or a rejected key means the provider is up. */
const PROVIDER_FAILURES: SimFailure[] = ["http_429", "http_5xx", "timeout", "network"];

export type BreakerState = "closed" | "open" | "half-open";

type Store = Pick<Redis, "get" | "set" | "del" | "incrby" | "expire">;

export async function breakerState(redis: Pick<Redis, "get"> | null, now = Date.now()): Promise<BreakerState> {
  if (!redis) return "closed";
  const until = Number((await redis.get<number>(breakerKeys.openUntil)) ?? 0);
  if (!until) return "closed";
  return now < until ? "open" : "half-open";
}

/** Whether this run may call the model. When half-open, only one caller at a time may. */
export async function breakerAllows(redis: Store | null, now = Date.now()): Promise<boolean> {
  if (!redis) return true;
  try {
    const state = await breakerState(redis, now);
    if (state === "closed") return true;
    if (state === "open") return false;
    return (await redis.set(breakerKeys.probe, 1, { nx: true, ex: PROBE_SECONDS })) === "OK";
  } catch (err) {
    console.error("[breaker] store unavailable, letting the call through:", err instanceof Error ? err.message : err);
    return true;
  }
}

/** Report how a run ended: whether it was answered, and why each failed attempt failed. */
export async function breakerRecord(
  redis: Store | null,
  answered: boolean,
  failures: SimFailure[],
  now = Date.now(),
): Promise<void> {
  if (!redis) return;
  try {
    // Only the failures since the provider last answered with anything.
    const lastAnswer = failures.findLastIndex((f) => !PROVIDER_FAILURES.includes(f));
    const inARow = answered ? 0 : failures.length - 1 - lastAnswer;
    if (inARow === 0) {
      await redis.del(breakerKeys.streak, breakerKeys.openUntil, breakerKeys.probe);
      return;
    }

    const wasProbe = (await breakerState(redis, now)) === "half-open";
    const streak = await redis.incrby(breakerKeys.streak, inARow);
    await redis.expire(breakerKeys.streak, STREAK_SECONDS);
    if (!wasProbe && streak < TRIP_AFTER) return;

    console.error(`[breaker] open for ${OPEN_MS / 1000}s (${failures.join(",")})`);
    await redis.set(breakerKeys.openUntil, now + OPEN_MS, { ex: STREAK_SECONDS });
    await redis.del(breakerKeys.streak, breakerKeys.probe);
  } catch (err) {
    console.error("[breaker] could not record a run:", err instanceof Error ? err.message : err);
  }
}
