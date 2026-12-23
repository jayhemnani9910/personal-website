import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { SloCard } from "./SloCard";

const answer = (slo: object, breaker = "closed") =>
  vi.stubGlobal("fetch", vi.fn(async () => Response.json({ slo, breaker })));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("SloCard", () => {
  it("shows the rate, the runs behind it and the budget", async () => {
    answer({ good: 97, total: 100, ratio: 0.97, budgetLeft: 2 });
    render(<SloCard />);
    expect(await screen.findByText("97.0%")).toBeTruthy();
    expect(screen.getByText("97 of 100")).toBeTruthy();
    expect(screen.getByText(/runs reach the model/)).toBeTruthy();
  });

  it("does not claim a rate before the first run", async () => {
    answer({ good: 0, total: 0, ratio: null, budgetLeft: 0 });
    render(<SloCard />);
    expect(await screen.findByText("no runs yet")).toBeTruthy();
  });

  it("says so when the numbers cannot be read", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 503 })));
    render(<SloCard />);
    expect(await screen.findByText("unavailable")).toBeTruthy();
  });
});
