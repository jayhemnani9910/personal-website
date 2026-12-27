"use client";

import { useEffect, useRef, useState } from "react";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import { BTN, pad } from "../desk";
import { useInView } from "./useInView";

const STAGES = [
  { name: "Scramble", shows: "R U2 F′ …" },
  { name: "Inspect", shows: "15 s" },
  { name: "Solve", shows: "14.21" },
  { name: "Save", shows: "in your browser" },
  { name: "Stats", shows: "Ao5 14.33" },
];
const STAGE_MS = 900;

/** The five stages of one solve, lit up one after the other, once. */
export function SolveFlow() {
  const root = useRef<HTMLDivElement>(null);
  const seen = useInView(root);
  const reduced = usePrefersReducedMotion();
  const [at, setAt] = useState(-1);
  const playing = seen && !reduced && at < STAGES.length;

  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(() => setAt(at + 1), at < 0 ? 200 : STAGE_MS);
    return () => clearTimeout(timer);
  }, [playing, at]);

  return (
    <div ref={root}>
      <ol className="grid list-none gap-3 sm:grid-cols-5">
        {STAGES.map((stage, i) => (
          <li
            key={stage.name}
            className={`flex items-baseline gap-3 rounded-[var(--tr-r-lg)] border-[1.5px] border-tr-hairline p-3.5 transition-colors duration-[var(--tr-dur-base)] ease-[var(--tr-ease)] sm:flex-col sm:gap-1.5 ${
              playing && i === at ? "bg-tr-butter shadow-[var(--tr-shadow-btn)]" : "bg-tr-surface-1"
            }`}
          >
            <span className={"font-mono text-[11px] text-tr-text-mute"}>{pad(i + 1)}</span>
            <span className="text-[16px] font-bold">{stage.name}</span>
            <span className="ml-auto font-mono text-[13px] text-tr-text-mute sm:ml-0">{stage.shows}</span>
          </li>
        ))}
      </ol>
      {!reduced && (
        <button type="button" className={`${BTN} mt-5 disabled:opacity-50`} disabled={playing} onClick={() => setAt(0)}>
          Play again
        </button>
      )}
    </div>
  );
}
