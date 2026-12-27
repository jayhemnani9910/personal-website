"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { SOLVED } from "../home-desk/cube";
import type { Cube3D } from "./cube3d";
import { StillCube } from "./StillCube";

// A swipe across the cube turns it about half way round.
const DRAG_RADIANS = Math.PI;

/**
 * The 3D cube in a box. three.js loads only once the box is near the screen;
 * until then, and for good without WebGL, a flat drawing stands in.
 */
export function CubeView({
  still = SOLVED,
  label,
  className = "",
  onReady,
}: {
  /** What the flat drawing shows. */
  still?: string;
  label: string;
  className?: string;
  /** Called with the cube once it can be drawn, and with null when it goes. */
  onReady: (cube: Cube3D | null) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const cube = useRef<Cube3D | null>(null);
  const [phase, setPhase] = useState<"still" | "ready" | "failed">("still");
  const ready = useEffectEvent(onReady);

  useEffect(() => {
    const el = box.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    let gone = false;
    const near = new IntersectionObserver(
      async ([entry]) => {
        if (!entry.isIntersecting) return;
        near.disconnect();
        try {
          const { createCube3D } = await import("./cube3d");
          if (gone) return;
          cube.current = createCube3D(el);
          setPhase("ready");
          ready(cube.current);
        } catch {
          // No WebGL, or the download failed: the drawing stays.
          if (!gone) setPhase("failed");
        }
      },
      { rootMargin: "300px" },
    );
    near.observe(el);
    return () => {
      gone = true;
      near.disconnect();
      if (!cube.current) return;
      cube.current.dispose();
      cube.current = null;
      ready(null);
    };
  }, []);

  const last = useRef<{ x: number; y: number } | null>(null);

  return (
    <div className={`relative ${className}`}>
      <div
        ref={box}
        role="img"
        aria-label={label}
        // pan-y: a sideways swipe turns the cube, an up-and-down one still
        // scrolls the page.
        className={`absolute inset-0 touch-pan-y select-none ${phase === "ready" ? "cursor-grab active:cursor-grabbing" : ""}`}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          last.current = { x: e.clientX, y: e.clientY };
          e.currentTarget.setPointerCapture?.(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (!last.current) return;
          const scale = DRAG_RADIANS / Math.max(e.currentTarget.clientWidth, 1);
          cube.current?.orbit((e.clientY - last.current.y) * scale, (e.clientX - last.current.x) * scale);
          last.current = { x: e.clientX, y: e.clientY };
        }}
        onPointerUp={() => (last.current = null)}
        onPointerCancel={() => (last.current = null)}
      />
      {phase !== "ready" && (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-3">
          <StillCube state={still} className="h-[72%]" />
          {phase === "failed" && (
            <p className="font-mono text-[12px] text-tr-text-faint">3D can&apos;t run here. The timer still works.</p>
          )}
        </div>
      )}
    </div>
  );
}
