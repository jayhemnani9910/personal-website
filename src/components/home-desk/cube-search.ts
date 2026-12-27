// Once the solver has a first answer, it gets this long to find shorter ones.
const SEARCH_BUDGET_MS = 1500;
// The worker never answering (a failed load) falls back to undoing the scramble.
const SEARCH_CAP_MS = 8000;

export type Search = { result: Promise<string[] | null>; stop: () => void };

/** Asks the solver worker for the shortest solve it can find in its budget. */
export function search(state: string): Search {
  if (typeof Worker === "undefined") return { result: Promise.resolve(null), stop: () => {} };
  const worker = new Worker(new URL("./cube.worker.ts", import.meta.url));
  let best: string[] | null = null;
  let finish = () => {};
  const result = new Promise<string[] | null>((resolve) => {
    const timers = [setTimeout(() => finish(), SEARCH_CAP_MS)];
    finish = () => {
      timers.forEach(clearTimeout);
      worker.terminate();
      resolve(best);
    };
    worker.onmessage = (e: MessageEvent<string | null>) => {
      if (e.data === null) return finish();
      if (!best) timers.push(setTimeout(finish, SEARCH_BUDGET_MS));
      best = e.data.split(" ").filter(Boolean);
    };
    worker.onerror = () => finish();
  });
  worker.postMessage(state);
  return { result, stop: () => finish() };
}
