"use client";

import { useRef, useState } from "react";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import { SOLVED, applyMoves, undo } from "../home-desk/cube";
import { BTN } from "../desk";
import type { Cube3D } from "./cube3d";
import { CubeView } from "./CubeView";

const MOVES = "R U2 F' L D R2 B U' L2 F".split(" ");
const TURN_MS = 260;

/** Click a move and the cube shows how it should look at that point. */
export function ScrambleSteps() {
  const reduced = usePrefersReducedMotion();
  const cube = useRef<Cube3D | null>(null);
  // How many moves are done.
  const [done, setDone] = useState(0);

  const go = (to: number) => {
    const next = Math.min(Math.max(to, 0), MOVES.length);
    const ms = reduced ? 0 : TURN_MS;
    // One step turns the layer; a jump shows the position.
    if (next === done + 1) void cube.current?.turn(MOVES[done], ms);
    else if (next === done - 1) void cube.current?.turn(undo([MOVES[next]])[0], ms);
    else cube.current?.show(applyMoves(SOLVED, MOVES.slice(0, next)));
    setDone(next);
  };

  return (
    <div className="grid items-center gap-6 sm:grid-cols-2">
      <CubeView
        label={done ? `3D cube after ${MOVES.slice(0, done).join(" ")}` : "3D cube, solved"}
        className="h-[260px]"
        onReady={(c) => {
          cube.current = c;
          c?.show(applyMoves(SOLVED, MOVES.slice(0, done)));
        }}
      />
      <div>
        <ol className="flex list-none flex-wrap gap-2">
          {MOVES.map((move, i) => (
            <li key={i}>
              <button
                type="button"
                aria-current={i + 1 === done ? "step" : undefined}
                aria-label={`Move ${i + 1}: ${move}`}
                onClick={() => go(i + 1)}
                className={`desk-press h-11 min-w-11 cursor-pointer rounded-[var(--tr-r-md)] border-[1.5px] border-tr-hairline px-2 font-mono text-[15px] font-semibold [--desk-press:1px] ${
                  i + 1 === done ? "bg-tr-butter" : i < done ? "bg-tr-surface-2" : "bg-tr-surface-1 hover:bg-tr-surface-2"
                }`}
              >
                {move}
              </button>
            </li>
          ))}
        </ol>
        <div className="mt-5 flex gap-3">
          <button type="button" className={`${BTN} disabled:opacity-50`} disabled={done === 0} onClick={() => go(done - 1)}>
            ← back
          </button>
          <button type="button" className={`${BTN} disabled:opacity-50`} disabled={done === MOVES.length} onClick={() => go(done + 1)}>
            next →
          </button>
        </div>
      </div>
    </div>
  );
}
