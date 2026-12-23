import { describe, expect, it } from "vitest";
import { SLO_DAYS, readSlo, sloKey, sloResult } from "./fde-slo";

const NOW = new Date("2026-12-23T12:00:00Z");

const reader = (counts: Record<string, number | string>) => ({
  mget: (async (...keys: string[]) => keys.map((k) => counts[k] ?? null)) as never,
});

describe("sloResult", () => {
  it("counts only runs that needed the model", () => {
    expect(sloResult("ok")).toBe("good");
    expect(sloResult("gave_up")).toBe("bad");
    expect(sloResult("circuit_open")).toBe("bad");
    for (const o of ["cache_hit", "rate_limited", "no_runtime", "over_budget"] as const) expect(sloResult(o)).toBeNull();
  });
});

describe("readSlo", () => {
  it("has no ratio before the first run, rather than 0% or 100%", async () => {
    expect(await readSlo(reader({}), NOW)).toMatchObject({ total: 0, ratio: null, budgetLeft: 0 });
  });

  it("adds up the window, strings included, and leaves older days out", async () => {
    const day = (ago: number) => new Date(NOW.getTime() - ago * 86_400_000);
    const slo = await readSlo(
      reader({
        [sloKey("good", day(0))]: "90",
        [sloKey("good", day(SLO_DAYS - 1))]: 7,
        [sloKey("bad", day(3))]: 3,
        [sloKey("bad", day(SLO_DAYS))]: 50,
      }),
      NOW,
    );
    expect(slo).toMatchObject({ good: 97, total: 100, ratio: 0.97, budgetLeft: 2 });
  });

  it("goes negative once the target is missed", async () => {
    const slo = await readSlo(reader({ [sloKey("good", NOW)]: 18, [sloKey("bad", NOW)]: 2 }), NOW);
    expect(slo.budgetLeft).toBe(-1);
  });
});
