import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Redis } from "@upstash/redis";
import { OPEN_MS, TRIP_AFTER, breakerAllows, breakerKeys, breakerRecord, breakerState } from "./breaker";

const T0 = 1_800_000_000_000;

let data: Map<string, number>;
let redis: Redis;

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  data = new Map();
  redis = {
    get: async (k: string) => data.get(k) ?? null,
    set: async (k: string, v: number, opts?: { nx?: boolean }) => {
      if (opts?.nx && data.has(k)) return null;
      data.set(k, v);
      return "OK";
    },
    del: async (...ks: string[]) => ks.filter((k) => data.delete(k)).length,
    incrby: async (k: string, n: number) => {
      data.set(k, (data.get(k) ?? 0) + n);
      return data.get(k)!;
    },
    expire: async () => 1,
  } as unknown as Redis;
});

const fail = (now = T0) => breakerRecord(redis, false, ["http_5xx"], now);
async function trip() {
  for (let i = 0; i < TRIP_AFTER; i++) await fail();
}

describe("circuit breaker", () => {
  it("stays closed below the threshold and opens on it", async () => {
    for (let i = 0; i < TRIP_AFTER - 1; i++) await fail();
    expect(await breakerAllows(redis, T0)).toBe(true);
    await fail();
    expect(await breakerState(redis, T0)).toBe("open");
    expect(await breakerAllows(redis, T0 + OPEN_MS - 1)).toBe(false);
  });

  it("counts both tries of a run", async () => {
    await breakerRecord(redis, false, ["timeout", "network"], T0);
    expect(data.get(breakerKeys.streak)).toBe(2);
  });

  it("starts again after an answer, so only failures in a row count", async () => {
    for (let i = 0; i < TRIP_AFTER - 1; i++) await fail();
    await breakerRecord(redis, true, ["http_5xx"], T0);
    await fail();
    expect(await breakerState(redis, T0)).toBe("closed");
  });

  // The provider answered, just not usefully: that is not an outage.
  it("does not trip on bad answers or a rejected key", async () => {
    for (let i = 0; i < TRIP_AFTER * 2; i++) await breakerRecord(redis, false, ["shape", "unparseable"], T0);
    for (let i = 0; i < TRIP_AFTER * 2; i++) await breakerRecord(redis, false, ["http_4xx"], T0);
    expect(await breakerState(redis, T0)).toBe("closed");
  });

  it("lets exactly one run test the provider once the wait is over", async () => {
    await trip();
    const later = T0 + OPEN_MS;
    expect(await breakerState(redis, later)).toBe("half-open");
    expect(await breakerAllows(redis, later)).toBe(true);
    expect(await breakerAllows(redis, later)).toBe(false);
  });

  it("closes when the test run is answered", async () => {
    await trip();
    await breakerAllows(redis, T0 + OPEN_MS);
    await breakerRecord(redis, true, [], T0 + OPEN_MS);
    expect(await breakerState(redis, T0 + OPEN_MS)).toBe("closed");
  });

  it("opens again on one failure when the test run fails", async () => {
    await trip();
    const later = T0 + OPEN_MS;
    await breakerAllows(redis, later);
    await fail(later);
    expect(await breakerState(redis, later + 1)).toBe("open");
    // The probe slot was given back, so the next wait ends in a new test.
    expect(await breakerAllows(redis, later + OPEN_MS)).toBe(true);
  });

  it("lets every call through with no store, or a broken one", async () => {
    const broken = new Proxy({}, { get: () => async () => Promise.reject(new Error("down")) }) as Redis;
    expect(await breakerAllows(null)).toBe(true);
    expect(await breakerAllows(broken)).toBe(true);
    await expect(breakerRecord(broken, false, ["http_5xx"])).resolves.toBeUndefined();
  });
});
