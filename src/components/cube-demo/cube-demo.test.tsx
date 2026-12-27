import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { SOLVED, applyMoves, undo } from "../home-desk/cube";
import { CASES } from "./AppPreviews";
import { Averages } from "./Averages";
import { CubeDemo, FIRST_SCRAMBLE } from "./CubeDemo";
import { averageOf, best, formatTime } from "./solves";

describe("solve times", () => {
  it("cuts to hundredths and shows minutes past 60 seconds", () => {
    expect(formatTime(0)).toBe("0.00");
    expect(formatTime(12349)).toBe("12.34");
    expect(formatTime(59999)).toBe("59.99");
    expect(formatTime(62500)).toBe("1:02.50");
  });

  it("averages the last solves without the best and the worst", () => {
    expect(averageOf([1, 2, 3, 4], 5)).toBeNull();
    expect(averageOf([99000, 14210, 12080, 16900, 13770, 15020], 5)).toBe(14330);
    expect(best([])).toBeNull();
    expect(best([3000, 1000])).toBe(1000);
  });
});

describe("last-layer pictures", () => {
  it.each(CASES)("$type $name leaves the first two layers solved", ({ type, alg }) => {
    const state = applyMoves(SOLVED, undo(alg.split(" ")));
    // Rows two and three of each side, and the whole bottom.
    for (const face of [1, 2, 4, 5]) {
      expect(state.slice(face * 9 + 3, face * 9 + 9)).toBe(SOLVED.slice(face * 9 + 3, face * 9 + 9));
    }
    expect(state.slice(27, 36)).toBe("D".repeat(9));
    expect(state.slice(0, 9) === "U".repeat(9)).toBe(type === "PLL");
  });
});

describe("CubeDemo", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "performance", "requestAnimationFrame", "cancelAnimationFrame"] });
    vi.advanceTimersByTime(1000);
  });
  afterEach(() => vi.useRealTimers());

  const pad = () => screen.getByRole("button", { name: /^Timer/ });
  const stat = (label: string) => within(screen.getByText(label).parentElement!).getByRole("definition").textContent;
  const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

  async function solveOnce(ms: number) {
    fireEvent.keyDown(pad(), { key: " " });
    await wait(350);
    fireEvent.keyUp(pad(), { key: " " });
    expect(screen.getByRole("button", { name: "Stop the timer" })).toBeDefined();
    await wait(ms);
    fireEvent.keyDown(window, { key: "x" });
    await wait(600);
  }

  it("opens on a scrambled cube with its scramble written out", () => {
    render(<CubeDemo />);
    expect(applyMoves(SOLVED, FIRST_SCRAMBLE)).not.toBe(SOLVED);
    expect(screen.getByText("scramble").nextElementSibling?.textContent).toBe(FIRST_SCRAMBLE.join(""));
  });

  it("times a solve, keeps it, and hands out a new scramble", async () => {
    render(<CubeDemo />);
    expect(stat("Best")).toBe("–");
    await solveOnce(2000);
    expect(Number(stat("Best"))).toBeCloseTo(2, 1);
    expect(screen.getByText("scramble").nextElementSibling?.textContent).not.toBe(FIRST_SCRAMBLE.join(""));
  });

  it("fills in the Ao5 on the fifth solve", async () => {
    render(<CubeDemo />);
    for (const ms of [1000, 2000, 3000, 4000]) await solveOnce(ms);
    expect(stat("Ao5")).toBe("–");
    await solveOnce(5000);
    expect(Number(stat("Ao5"))).toBeCloseTo(3, 1);
  });

  it("does not start on a short press", async () => {
    render(<CubeDemo />);
    fireEvent.keyDown(pad(), { key: " " });
    await wait(100);
    fireEvent.keyUp(pad(), { key: " " });
    expect(screen.queryByRole("button", { name: "Stop the timer" })).toBeNull();
  });

  it("throws the solve away on Escape", async () => {
    render(<CubeDemo />);
    fireEvent.keyDown(pad(), { key: " " });
    await wait(350);
    fireEvent.keyUp(pad(), { key: " " });
    await wait(1000);
    fireEvent.keyDown(window, { key: "Escape" });
    expect(stat("Best")).toBe("–");
    expect(pad().textContent).toContain("0.00");
  });

  it("solves the scrambled cube, and says so when there is nothing to solve", async () => {
    render(<CubeDemo />);
    fireEvent.click(screen.getByRole("button", { name: "Solve it" }));
    await wait(10);
    expect(screen.getByText(/^Solved in \d+ moves\.$/)).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "Solve it" }));
    await wait(10);
    expect(screen.getByText("Already solved. Scramble it first.")).toBeDefined();
  });

  it("leaves Space alone outside the timer, so it still scrolls the page", () => {
    render(<CubeDemo />);
    expect(fireEvent.keyDown(document.body, { key: " " })).toBe(true);
    expect(fireEvent.keyDown(pad(), { key: " " })).toBe(false);
  });
});

describe("Averages", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("drops the best and the worst and shows the Ao5 once it has been seen", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        constructor(private tell: (entries: { isIntersecting: boolean }[]) => void) {}
        observe() {
          this.tell([{ isIntersecting: true }]);
        }
        disconnect() {}
      },
    );
    render(<Averages />);
    expect(screen.getByText("…")).toBeDefined();
    await act(() => vi.advanceTimersByTimeAsync(1200));
    expect(screen.getByText("14.33")).toBeDefined();
    expect(screen.getByText("12.08").className).toContain("line-through");
    expect(screen.getByText("16.90").className).toContain("line-through");
    expect(screen.getByText("14.21").className).not.toContain("line-through");
  });
});
