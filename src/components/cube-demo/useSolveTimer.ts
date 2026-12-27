"use client";

import { useEffect, useEffectEvent, useRef, useState, type RefObject } from "react";

// How long to hold before letting go starts the clock, so a slip does not.
const HOLD_MS = 300;
// Two hands or a bouncing key right after a stop must not start the next solve,
// and a bounce right after the start is not a solve.
const RESTART_MS = 500;
const SHORTEST_MS = 150;

export type TimerPhase = "rest" | "holding" | "ready" | "running";

/**
 * The full app's timer: hold, let go to start, any key or a tap inside `root`
 * stops it, Escape throws the solve away.
 */
export function useSolveTimer(
  root: RefObject<HTMLElement | null>,
  { onStart, onSolve }: { onStart: () => void; onSolve: (ms: number) => void },
) {
  const [phase, setPhase] = useState<TimerPhase>("rest");
  const [elapsed, setElapsed] = useState(0);
  const startedAt = useRef(0);
  const stoppedAt = useRef(-Infinity);
  const holding = useRef<ReturnType<typeof setTimeout> | null>(null);

  const cancelHold = () => {
    if (holding.current === null) return;
    clearTimeout(holding.current);
    holding.current = null;
    setPhase("rest");
  };

  const start = () => {
    if (phase === "running" || performance.now() - stoppedAt.current < RESTART_MS) return;
    startedAt.current = performance.now();
    setElapsed(0);
    setPhase("running");
    onStart();
  };

  const press = () => {
    if (phase !== "rest" || holding.current !== null || performance.now() - stoppedAt.current < RESTART_MS) return;
    setPhase("holding");
    holding.current = setTimeout(() => setPhase("ready"), HOLD_MS);
  };

  const release = () => {
    if (holding.current === null) return;
    const ready = phase === "ready";
    cancelHold();
    if (ready) start();
  };

  const stop = useEffectEvent((keep: boolean) => {
    const ms = performance.now() - startedAt.current;
    if (keep && ms < SHORTEST_MS) return;
    stoppedAt.current = performance.now();
    setPhase("rest");
    setElapsed(keep ? ms : 0);
    if (keep) onSolve(ms);
  });

  const running = phase === "running";
  useEffect(() => {
    if (!running) return;
    let frame = 0;
    const tick = () => {
      setElapsed(performance.now() - startedAt.current);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    // On the window and first in line: the key that stops the clock must do
    // nothing else, wherever the focus is.
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!e.repeat) stop(e.key !== "Escape");
    };
    const onPointer = (e: PointerEvent) => {
      if (root.current?.contains(e.target as Node)) stop(true);
    };
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("pointerdown", onPointer, true);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("pointerdown", onPointer, true);
    };
  }, [running, root]);

  useEffect(
    () => () => {
      if (holding.current !== null) clearTimeout(holding.current);
    },
    [],
  );

  return { phase, elapsed, press, release, cancelHold, start };
}
