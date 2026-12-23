"use client";

import { useEffect, useState } from "react";
import { CARD, LABEL } from "@/components/desk";
import type { BreakerState } from "@/lib/breaker";
import type { Slo } from "@/lib/fde-slo";

type Live = { slo: Slo; breaker: BreakerState };

const BREAKER_TEXT: Record<BreakerState, string> = {
  closed: "closed: runs reach the model",
  open: "open: runs skip the model",
  "half-open": "half-open: the next run is a test",
};

/** Read in the browser, so the page itself stays static and served from the CDN. */
export function SloCard() {
  const [live, setLive] = useState<Live | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/fde-sim", { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`http ${res.status}`))))
      .then(setLive)
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, []);

  const slo = live?.slo;
  const rate = failed ? "unavailable" : !slo ? "loading" : slo.ratio === null ? "no runs yet" : `${(slo.ratio * 100).toFixed(1)}%`;
  const runs = slo ? `${slo.good} of ${slo.total}` : "–";
  const budget = !slo ? "–" : slo.budgetLeft >= 0 ? String(slo.budgetLeft) : `over by ${-slo.budgetLeft}`;

  return (
    <dl aria-live="polite" className={`${CARD} grid gap-x-8 gap-y-6 p-6 sm:grid-cols-2 lg:grid-cols-4`}>
      <Stat label="answered" value={rate} />
      <Stat label="live runs, 30 days" value={runs} />
      <Stat label="failures left" value={budget} />
      <Stat label="breaker" value={live ? BREAKER_TEXT[live.breaker] : "–"} small />
    </dl>
  );
}

function Stat({ label, value, small }: { label: string; value: string; small?: boolean }) {
  return (
    <div>
      <dt className={LABEL}>{label}</dt>
      <dd className={`mt-2 font-bold leading-snug ${small ? "text-[17px]" : "text-[24px]"}`}>{value}</dd>
    </div>
  );
}
