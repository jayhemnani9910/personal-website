"use client";

import { useEffect, useRef, useState } from "react";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import { BTN, LABEL } from "../desk";
import { averageOf, formatTime } from "./solves";
import { useInView } from "./useInView";

const FIRST = [14210, 12080, 16900, 13770, 15020];
const WAIT_MS = 1100;

// 11 to 18 seconds, in hundredths.
const randomTimes = () => Array.from({ length: 5 }, () => 11000 + Math.floor(Math.random() * 700) * 10);

/** Five times as bars; the best and the worst drop out and leave the Ao5. */
export function Averages() {
  const root = useRef<HTMLDivElement>(null);
  const seen = useInView(root);
  const reduced = usePrefersReducedMotion();
  const [times, setTimes] = useState(FIRST);
  const [dropped, setDropped] = useState(false);
  const done = dropped || reduced;

  useEffect(() => {
    if (!seen || done) return;
    const timer = setTimeout(() => setDropped(true), WAIT_MS);
    return () => clearTimeout(timer);
  }, [seen, done, times]);

  const fastest = times.indexOf(Math.min(...times));
  const slowest = times.lastIndexOf(Math.max(...times));

  return (
    <div ref={root}>
      <div className="grid items-end gap-6 sm:grid-cols-[minmax(0,1fr)_auto]">
        <ol className="flex h-[210px] list-none items-end gap-2 border-b-[1.5px] border-tr-hairline sm:gap-4">
          {times.map((time, i) => {
            const out = i === fastest || i === slowest;
            return (
              <li key={i} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end">
                <span className={`font-mono text-[11px] text-tr-text-mute ${out && done ? "" : "invisible"}`}>
                  {i === fastest ? "best" : "worst"}
                </span>
                <span className={`font-mono text-[13px] font-semibold ${out && done ? "text-tr-text-faint line-through" : ""}`}>
                  {formatTime(time)}
                </span>
                <span
                  aria-hidden="true"
                  className={`mt-1 block w-full border-[1.5px] border-tr-hairline transition-colors duration-[var(--tr-dur-base)] ${
                    out && done ? "border-dashed" : ""
                  }`}
                  // Inline: only this chart needs them, and the site's CSS has a budget.
                  style={{
                    height: `${(time / 18000) * 70}%`,
                    maxWidth: 72,
                    borderBottom: 0,
                    borderRadius: "var(--tr-r-sm) var(--tr-r-sm) 0 0",
                    background: out && done ? "transparent" : "var(--tr-mint)",
                  }}
                />
              </li>
            );
          })}
        </ol>
        <div className="sm:w-[150px]">
          <p className={LABEL}>Ao5</p>
          <p className="text-[40px] font-extrabold leading-none tracking-[-0.03em] tabular-nums">
            {done ? formatTime(averageOf(times, 5)!) : "…"}
          </p>
        </div>
      </div>
      <button
        type="button"
        className={`${BTN} mt-5`}
        onClick={() => {
          setTimes(randomTimes());
          setDropped(false);
        }}
      >
        New times
      </button>
    </div>
  );
}
