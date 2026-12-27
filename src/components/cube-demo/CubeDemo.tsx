"use client";

import { useEffect, useEffectEvent, useRef, useState, type KeyboardEvent, type MouseEvent } from "react";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import { search, type Search } from "../home-desk/cube-search";
import { SOLVED, applyMove, applyMoves, randomScramble, undo } from "../home-desk/cube";
import { BTN, BTN_PRIMARY, CARD, LABEL } from "../desk";
import type { Cube3D } from "./cube3d";
import { CubeView } from "./CubeView";
import { averageOf, best, formatTime } from "./solves";
import { useSolveTimer } from "./useSolveTimer";

const SCRAMBLE_LENGTH = 20;
// The server and the browser have to draw the same first cube, so the first
// scramble is a fixed one.
export const FIRST_SCRAMBLE = "D2 F' R U2 L B' U R2 F D' L2 U' B R' F2 U L' D B2 R".split(" ");

const TURN_MS = 180;
const SCRAMBLE_MS = 90;
const SOLVE_MS = 300;
const PAUSE_MS = 1500;

const FACE_KEYS = ["R", "L", "U", "D", "F", "B"];

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

type Mode = "loop" | "idle" | "scrambling" | "thinking" | "solving";
/** The moves written above the cube; `at` is the one being turned. */
type Line = { label: "scramble" | "solution"; moves: string[]; at: number };

const STATUS: Record<Mode, string> = {
  loop: "Playing by itself. Click or tap to take over.",
  idle: "",
  scrambling: "Scrambling…",
  thinking: "Looking for a short solve…",
  solving: "Solving…",
};

const faceButton =
  "desk-press grid h-10 w-11 cursor-pointer place-items-center rounded-[var(--tr-r-md)] border-[1.5px] border-tr-hairline bg-tr-surface-1 font-mono text-[14px] font-semibold [--desk-press:1px] hover:bg-tr-surface-2";

export function CubeDemo() {
  const reduced = usePrefersReducedMotion();
  const root = useRef<HTMLDivElement>(null);
  const pad = useRef<HTMLButtonElement>(null);
  const cube = useRef<Cube3D | null>(null);

  // The cube as it stands, and every move since it was last solved.
  const state = useRef(applyMoves(SOLVED, FIRST_SCRAMBLE));
  const history = useRef<string[]>(FIRST_SCRAMBLE);
  // The whole scramble while it is being played, so an interruption can jump
  // to its end.
  const target = useRef<string[] | null>(null);
  // Each new thing the cube does takes the next number; an older one that
  // wakes up and finds the number changed stops.
  const run = useRef(0);
  const pending = useRef<Search | null>(null);

  const [ready, setReady] = useState(false);
  const [visible, setVisible] = useState(false);
  const [mode, setMode] = useState<Mode>("loop");
  const [note, setNote] = useState("");
  const [scramble, setScramble] = useState(FIRST_SCRAMBLE);
  const [line, setLine] = useState<Line>({ label: "scramble", moves: FIRST_SCRAMBLE, at: FIRST_SCRAMBLE.length });
  const [times, setTimes] = useState<number[]>([]);

  /** Puts the cube, at once, where `moves` leave a solved one. */
  const place = (moves: string[]) => {
    state.current = applyMoves(SOLVED, moves);
    history.current = moves;
    cube.current?.show(state.current);
  };

  const turn = async (move: string, ms: number) => {
    state.current = applyMove(state.current, move);
    history.current = [...history.current, move];
    await cube.current?.turn(move, ms);
  };

  /** Plays moves one by one. False when something else took over. */
  const play = async (id: number, label: Line["label"], moves: string[], ms: number) => {
    for (const [at, move] of moves.entries()) {
      setLine({ label, moves, at });
      await turn(move, ms);
      if (run.current !== id) return false;
    }
    setLine({ label, moves, at: moves.length });
    return true;
  };

  /** Ends whatever the cube is doing; a scramble under way lands complete. */
  const interrupt = () => {
    pending.current?.stop();
    pending.current = null;
    if (target.current) place(target.current);
    target.current = null;
    setNote("");
    setMode("idle");
    return ++run.current;
  };

  const loop = useEffectEvent(async () => {
    const id = ++run.current;
    let moves = scramble;
    for (;;) {
      target.current = moves;
      place(moves);
      setScramble(moves);
      setLine({ label: "scramble", moves, at: moves.length });
      await sleep(PAUSE_MS);
      if (run.current !== id || !(await play(id, "solution", undo(moves), SOLVE_MS))) return;
      await sleep(PAUSE_MS);
      if (run.current !== id) return;
      moves = randomScramble(SCRAMBLE_LENGTH);
      target.current = moves;
      place([]);
      setScramble(moves);
      if (!(await play(id, "scramble", moves, SCRAMBLE_MS))) return;
    }
  });

  /** Stops the cube where it is, with nothing left running. */
  const halt = useEffectEvent(() => {
    run.current++;
    pending.current?.stop();
  });

  const looping = mode === "loop";
  useEffect(() => {
    if (!ready || !looping || reduced || !visible) return;
    const begin = setTimeout(loop);
    return () => {
      clearTimeout(begin);
      halt();
    };
  }, [ready, looping, reduced, visible]);

  useEffect(() => {
    if (!root.current || typeof IntersectionObserver === "undefined") return;
    const seen = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0.2 });
    seen.observe(root.current);
    return () => {
      seen.disconnect();
      halt();
    };
  }, []);

  /** The first touch ends the loop on a scrambled cube, ready to be used. */
  const takeOver = () => {
    if (!looping) return;
    interrupt();
    setLine({ label: "scramble", moves: scramble, at: scramble.length });
  };

  const newScramble = async () => {
    const id = interrupt();
    const moves = randomScramble(SCRAMBLE_LENGTH);
    setScramble(moves);
    if (reduced || !cube.current) {
      place(moves);
      setLine({ label: "scramble", moves, at: moves.length });
      return;
    }
    place([]);
    target.current = moves;
    setMode("scrambling");
    if (!(await play(id, "scramble", moves, SCRAMBLE_MS))) return;
    target.current = null;
    setMode("idle");
  };

  const solve = async () => {
    const id = interrupt();
    if (state.current === SOLVED) {
      setNote("Already solved. Scramble it first.");
      return;
    }
    setMode("thinking");
    pending.current = search(state.current);
    const found = await pending.current.result;
    if (run.current !== id) return;
    pending.current = null;
    // Trust the solver only for moves that really do solve it.
    const moves = found && applyMoves(state.current, found) === SOLVED ? found : undo(history.current);
    if (reduced || !cube.current) {
      setLine({ label: "solution", moves, at: moves.length });
    } else {
      setMode("solving");
      if (!(await play(id, "solution", moves, SOLVE_MS))) return;
    }
    place([]);
    setMode("idle");
    setNote(`Solved in ${moves.length} moves.`);
  };

  const turnFace = (move: string) => {
    interrupt();
    void turn(move, reduced ? 0 : TURN_MS);
  };

  const timer = useSolveTimer(root, {
    onStart: () => {
      interrupt();
      setLine({ label: "scramble", moves: scramble, at: scramble.length });
    },
    onSolve: (ms) => {
      setTimes((t) => [...t, ms]);
      void newScramble();
      setNote(`${formatTime(ms)} saved.`);
    },
  });
  const running = timer.phase === "running";

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const face = e.key.length === 1 ? e.key.toUpperCase() : "";
    if (e.key === " " && e.target === pad.current) {
      e.preventDefault();
      if (!e.repeat) timer.press();
    } else if (e.key === "Escape") {
      timer.cancelHold();
    } else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      cube.current?.orbit(0, (e.key === "ArrowLeft" ? -1 : 1) * (Math.PI / 6));
    } else if (e.repeat) {
      return;
    } else if (FACE_KEYS.includes(face)) {
      turnFace(e.shiftKey ? `${face}'` : face);
    } else if (face === "G") {
      void newScramble();
    }
  };

  // After a click the keys belong to the timer again, so Space starts a solve
  // instead of pressing the button once more. Keyboard users keep their place.
  const clicked = (act: () => void) => (e: MouseEvent) => {
    act();
    if (e.detail > 0) pad.current?.focus({ preventScroll: true });
  };

  const face = (move: string) => (
    <button
      key={move}
      type="button"
      className={faceButton}
      aria-label={`Turn ${move[0]} ${move[1] ? "counter-clockwise" : "clockwise"}`}
      onClick={clicked(() => turnFace(move))}
    >
      {move.replace("'", "′")}
    </button>
  );

  const stats = [
    { label: "Best", value: best(times) },
    { label: "Ao5", value: averageOf(times, 5) },
    { label: "Ao12", value: averageOf(times, 12) },
  ];
  const status = mode === "loop" && reduced ? "" : STATUS[mode];
  // While the clock runs, a tap anywhere here stops it, buttons included.
  const quiet = running ? "pointer-events-none opacity-40" : "";

  return (
    <div
      ref={root}
      role="group"
      aria-label="Cube timer demo"
      onPointerDownCapture={takeOver}
      onKeyDownCapture={(e) => {
        if (e.key !== "Tab" && e.key !== "Shift") takeOver();
      }}
      onKeyDown={onKeyDown}
      className={`${CARD} px-3 py-5 shadow-[var(--tr-shadow-card)] sm:px-6`}
    >
      <p className={`text-center ${LABEL}`}>{line.label}</p>
      <p className="mx-auto mt-1 flex min-h-[3.2em] max-w-[62ch] flex-wrap content-start justify-center gap-x-[0.9ch] font-mono text-[14px] leading-relaxed sm:min-h-[1.7em]">
        {line.moves.map((move, i) => (
          <span key={i} className={i === line.at ? "-mx-1 rounded-[4px] bg-tr-butter px-1 font-bold" : i > line.at ? "text-tr-text-faint" : ""}>
            {move}
          </span>
        ))}
      </p>

      <div className="mt-2 flex items-center justify-center gap-1 sm:gap-6">
        <div className={`flex flex-col gap-1.5 ${quiet}`}>{FACE_KEYS.map((f) => face(f))}</div>
        <div className="min-w-0 max-w-[460px] flex-1" onClick={() => pad.current?.focus({ preventScroll: true })}>
          <CubeView
            still={applyMoves(SOLVED, FIRST_SCRAMBLE)}
            label="3D Rubik's cube. Drag it to look around."
            className="h-[clamp(270px,36vh,400px)]"
            onReady={(c) => {
              cube.current = c;
              c?.show(state.current);
              setReady(c !== null);
            }}
          />
        </div>
        <div className={`flex flex-col gap-1.5 ${quiet}`}>{FACE_KEYS.map((f) => face(`${f}'`))}</div>
      </div>

      <button
        ref={pad}
        type="button"
        aria-label={running ? "Stop the timer" : "Timer. Hold Space, let go to start"}
        className={`mx-auto mt-2 block cursor-pointer touch-manipulation select-none rounded-[var(--tr-r-lg)] px-6 [-webkit-touch-callout:none] ${
          timer.phase === "holding" ? "text-tr-warn" : timer.phase === "ready" ? "text-tr-ok" : "text-tr-text"
        }`}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          e.currentTarget.setPointerCapture?.(e.pointerId);
          timer.press();
        }}
        onPointerUp={timer.release}
        onPointerCancel={timer.cancelHold}
        onBlur={timer.cancelHold}
        onContextMenu={(e) => e.preventDefault()}
        onKeyUp={(e) => {
          if (e.key !== " ") return;
          e.preventDefault();
          timer.release();
        }}
        // Enter, and a screen reader's click, which has no hold to it.
        onClick={(e) => {
          if (e.detail === 0) timer.start();
        }}
      >
        <span className="block text-[clamp(56px,9vw,84px)] font-extrabold leading-none tracking-[-0.04em] tabular-nums">
          {formatTime(timer.elapsed)}
        </span>
        <span aria-hidden="true" className="mt-1 block font-mono text-[12px] text-tr-text-faint">
          {running ? (
            "any key or a tap stops it"
          ) : (
            <>
              <span className="pointer-coarse:hidden">hold Space or the timer, let go to start</span>
              <span className="hidden pointer-coarse:inline">hold the timer, let go to start</span>
            </>
          )}
        </span>
      </button>

      <div className={`mt-4 flex flex-wrap items-center justify-center gap-x-8 gap-y-4 ${quiet}`}>
        <div className="flex gap-3">
          <button type="button" className={BTN} onClick={clicked(() => void newScramble())}>
            Scramble
          </button>
          <button type="button" className={BTN_PRIMARY} onClick={clicked(() => void solve())}>
            Solve it
          </button>
        </div>
        <dl className="flex gap-6">
          {stats.map((s) => (
            <div key={s.label} className="min-w-[4.5ch] text-center">
              <dt className={LABEL}>{s.label}</dt>
              <dd className="text-[18px] font-bold tabular-nums">{s.value === null ? "–" : formatTime(s.value)}</dd>
            </div>
          ))}
        </dl>
      </div>
      <p aria-live="polite" className="mt-3 min-h-[1.5em] text-center font-mono text-[12px] text-tr-text-faint">
        {note || status}
      </p>
    </div>
  );
}
