// The service level objective for /api/fde-sim (ADR 0019): of the runs that
// needed the model, the share a visitor got an answer from, over 30 days.
//
// Cache hits are left out, since they would pass even with the model down.
// Runs the breaker skipped count as failures: the visitor asked and got no
// live answer, and not counting them would let an outage improve the number.
// Our own limits (rate limit, daily budget) are choices, not failures.

import type { Redis } from "@upstash/redis";
import type { SimOutcome } from "./fde-metrics";

export const SLO_TARGET = 0.95;
export const SLO_DAYS = 30;
/** A little past the window, so a day never expires while it still counts. */
export const SLO_TTL_SECONDS = 60 * 60 * 24 * (SLO_DAYS + 2);

export type SloResult = "good" | "bad";

export function sloResult(outcome: SimOutcome): SloResult | null {
  if (outcome === "ok") return "good";
  if (outcome === "gave_up" || outcome === "circuit_open") return "bad";
  return null;
}

export const sloKey = (result: SloResult, day: Date) => `fdesim:slo:${day.toISOString().slice(0, 10)}:${result}`;

export interface Slo {
  target: number;
  days: number;
  good: number;
  total: number;
  /** Share of runs answered. Null until there has been a run. */
  ratio: number | null;
  /** Failures still allowed at this volume before the target is missed. Negative once it is. */
  budgetLeft: number;
}

export async function readSlo(redis: Pick<Redis, "mget">, now = new Date()): Promise<Slo> {
  const days = Array.from({ length: SLO_DAYS }, (_, i) => new Date(now.getTime() - i * 86_400_000));
  // One mget rather than 60 reads.
  const counts = await redis.mget<(number | string | null)[]>(
    ...days.map((d) => sloKey("good", d)),
    ...days.map((d) => sloKey("bad", d)),
  );
  const sum = (from: number) => counts.slice(from, from + SLO_DAYS).reduce<number>((n, v) => n + Number(v ?? 0), 0);
  const good = sum(0);
  const bad = sum(SLO_DAYS);
  const total = good + bad;
  return {
    target: SLO_TARGET,
    days: SLO_DAYS,
    good,
    total,
    ratio: total > 0 ? good / total : null,
    // Rounded first: 100 * (1 - 0.95) is 5.000000000000004 in floating point.
    budgetLeft: Math.floor(Number((total * (1 - SLO_TARGET)).toFixed(6))) - bad,
  };
}
