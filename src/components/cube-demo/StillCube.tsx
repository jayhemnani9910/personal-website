import { SOLVED } from "../home-desk/cube";
import { PLASTIC, STICKER } from "./colors";

// The three faces in view, as corner + two edge directions in a drawing where
// the cube is 2 wide and 2 tall. Each is read row by row, as Kociemba does.
const W = 0.866;
const FACES = [
  { face: 0, at: [W, 0], col: [W, 0.5], row: [-W, 0.5] }, // U
  { face: 2, at: [0, 0.5], col: [W, 0.5], row: [0, 1] }, // F
  { face: 1, at: [W, 1], col: [W, -0.5], row: [0, 1] }, // R
];
const INSET = 0.07;

/** A flat drawing of an n×n cube: solved, or for a 3x3 at a facelet string. */
export function StillCube({ n = 3, state = SOLVED, className }: { n?: number; state?: string; className?: string }) {
  const point = ({ at, col, row }: (typeof FACES)[number], c: number, r: number) =>
    [0, 1].map((i) => (at[i] + (col[i] * c + row[i] * r) / n).toFixed(3)).join(",");
  const quad = (f: (typeof FACES)[number], c: number, r: number, size: number, inset: number) =>
    [
      [c + inset, r + inset],
      [c + size - inset, r + inset],
      [c + size - inset, r + size - inset],
      [c + inset, r + size - inset],
    ]
      .map(([x, y]) => point(f, x, y))
      .join(" ");
  return (
    <svg viewBox="-0.05 -0.05 1.832 2.1" aria-hidden="true" className={className}>
      {FACES.map((f) => (
        <g key={f.face}>
          <polygon points={quad(f, 0, 0, n, 0)} fill={PLASTIC} stroke={PLASTIC} strokeWidth={0.03} strokeLinejoin="round" />
          {Array.from({ length: n * n }, (_, i) => (
            <polygon
              key={i}
              points={quad(f, i % n, Math.floor(i / n), 1, INSET)}
              fill={STICKER[n === 3 ? state[f.face * 9 + i] : SOLVED[f.face * 9]]}
            />
          ))}
        </g>
      ))}
    </svg>
  );
}
