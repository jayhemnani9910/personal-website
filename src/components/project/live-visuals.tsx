"use client";

import dynamic from "next/dynamic";
import type { ComponentType } from "react";
import type { LiveVisual } from "@/lib/showcase";

// Each one loads on its own, from a client file: imported straight into the
// project route, they would ship to every project page.
const LIVE_VISUALS: Record<LiveVisual, ComponentType> = {
  "cube-demo": dynamic(() => import("../cube-demo/CubeDemo").then((m) => m.CubeDemo)),
  "cube-steps": dynamic(() => import("../cube-demo/ScrambleSteps").then((m) => m.ScrambleSteps)),
  "cube-flow": dynamic(() => import("../cube-demo/SolveFlow").then((m) => m.SolveFlow)),
  "cube-averages": dynamic(() => import("../cube-demo/Averages").then((m) => m.Averages)),
  "cube-previews": dynamic(() => import("../cube-demo/AppPreviews").then((m) => m.AppPreviews)),
};

export function LiveVisualSlot({ name }: { name: LiveVisual }) {
  const Visual = LIVE_VISUALS[name];
  return <Visual />;
}
