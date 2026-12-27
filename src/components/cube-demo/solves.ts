// Solve times in milliseconds, cut to hundredths the way official results are.
const cut = (ms: number) => Math.floor(ms / 10) * 10;

/** 12.34, or 1:02.50 past a minute. */
export function formatTime(ms: number): string {
  const hundredths = Math.floor(ms / 10);
  const minutes = Math.floor(hundredths / 6000);
  const seconds = ((hundredths % 6000) / 100).toFixed(2);
  return minutes ? `${minutes}:${seconds.padStart(5, "0")}` : seconds;
}

export const best = (times: number[]): number | null => (times.length ? Math.min(...times) : null);

/**
 * The average of the last `count` solves without the best and the worst one,
 * as speedcubers count it. Null until there are enough.
 */
export function averageOf(times: number[], count: 5 | 12): number | null {
  if (times.length < count) return null;
  const middle = times.slice(-count).map(cut).sort((a, b) => a - b).slice(1, -1);
  // Averages are rounded, not cut, in official results.
  return Math.round(middle.reduce((sum, t) => sum + t, 0) / middle.length / 10) * 10;
}
