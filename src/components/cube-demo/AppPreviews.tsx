import type { ReactNode } from "react";
import { SOLVED, applyMoves, undo } from "../home-desk/cube";
import { CARD } from "../desk";
import { BLANK, PLASTIC, STICKER } from "./colors";
import { StillCube } from "./StillCube";

/** A few of the app's last-layer cases, by the algorithm that solves each. */
export const CASES: { name: string; type: "PLL" | "OLL"; alg: string }[] = [
  { name: "T", type: "PLL", alg: "R U R' U' R' F R2 U' R' U' R U R' F'" },
  { name: "Jb", type: "PLL", alg: "R U R' F' R U R' U' R' F R2 U' R'" },
  { name: "27", type: "OLL", alg: "R U R' U R U2 R'" },
  { name: "26", type: "OLL", alg: "R U2 R' U' R U' R'" },
];

// The top layer from above: nine stickers, and a thin strip for each side.
// Facelets are in Kociemba order; the back and right rows read the other way.
const STRIPS: { at: (i: number) => [number, number, number, number]; facelet: (i: number) => number }[] = [
  { at: (i) => [i + 0.5, 3.6, 0.94, 0.35], facelet: (i) => 18 + i }, // F
  { at: (i) => [3.6, i + 0.5, 0.35, 0.94], facelet: (i) => 9 + (2 - i) }, // R
  { at: (i) => [i + 0.5, 0.05, 0.94, 0.35], facelet: (i) => 45 + (2 - i) }, // B
  { at: (i) => [0.05, i + 0.5, 0.35, 0.94], facelet: (i) => 36 + i }, // L
];

function CasePicture({ type, alg }: { type: "PLL" | "OLL"; alg: string }) {
  const state = applyMoves(SOLVED, undo(alg.split(" ")));
  // OLL is about where the top colour is, so the other stickers stay grey.
  const fill = (facelet: number) => (type === "OLL" && state[facelet] !== "U" ? BLANK : STICKER[state[facelet]]);
  return (
    <svg viewBox="0 0 4 4" aria-hidden="true" className="w-full">
      <rect x={0.45} y={0.45} width={3.1} height={3.1} rx={0.1} fill={PLASTIC} />
      {Array.from({ length: 9 }, (_, i) => (
        <rect key={i} x={(i % 3) + 0.55} y={Math.floor(i / 3) + 0.55} width={0.9} height={0.9} rx={0.08} fill={fill(i)} />
      ))}
      {STRIPS.map((strip, s) =>
        [0, 1, 2].map((i) => {
          const [x, y, width, height] = strip.at(i);
          return <rect key={`${s}${i}`} x={x} y={y} width={width} height={height} rx={0.06} fill={fill(strip.facelet(i))} stroke={PLASTIC} strokeWidth={0.04} />;
        }),
      )}
    </svg>
  );
}

// Made-up times, slowly getting faster.
const TREND = [24, 22.5, 25, 21, 22, 19.5, 21.5, 18.8, 19.6, 17.4, 18.6, 16.9, 17.8, 16.2];

function Preview({ title, children }: { title: string; children: ReactNode }) {
  return (
    <li className={`${CARD} flex flex-col gap-4 p-5`}>
      <div className="grid flex-1 place-items-center">{children}</div>
      <h3 className="text-[17px]">{title}</h3>
    </li>
  );
}

/** Small drawings of what only the full app does. */
export function AppPreviews() {
  const x = (i: number) => (i / (TREND.length - 1)) * 200;
  // Faster is lower: 26 s at the top, 15 s on the axis.
  const y = (t: number) => (26 - t) * 10;
  return (
    <ul className="grid list-none gap-4 sm:grid-cols-3">
      <Preview title="Cubes from 2x2 to 7x7">
        <div className="grid grid-cols-3 gap-3">
          {[2, 3, 4, 5, 6, 7].map((n) => (
            <StillCube key={n} n={n} className="w-full max-w-[72px]" />
          ))}
        </div>
      </Preview>
      <Preview title="PLL and OLL training, all 78 cases">
        <div className="grid grid-cols-2 gap-3">
          {CASES.map((c) => (
            <div key={c.name} className="w-[76px]">
              <CasePicture type={c.type} alg={c.alg} />
            </div>
          ))}
        </div>
      </Preview>
      <Preview title="Trend and histogram charts">
        <svg viewBox="-4 -4 208 118" aria-hidden="true" className="w-full max-w-[260px]">
          <path d="M0 0V110H200" fill="none" stroke="var(--tr-text)" strokeWidth={1.5} />
          <polyline points={TREND.map((t, i) => `${x(i)},${y(t)}`).join(" ")} fill="none" stroke="var(--tr-accent)" strokeWidth={2.5} strokeLinejoin="round" />
          {TREND.map((t, i) => (
            <circle key={i} cx={x(i)} cy={y(t)} r={3} fill="var(--tr-surface-1)" stroke="var(--tr-text)" strokeWidth={1.5} />
          ))}
        </svg>
      </Preview>
    </ul>
  );
}
