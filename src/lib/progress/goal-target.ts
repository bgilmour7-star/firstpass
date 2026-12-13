// Goal targets are scores in 0.5 steps, from 1.0 to 5.0, anywhere relative to where the team is now (decision 0071).
// A goal at or below the score means "keep it there". Pure.

export const STEP = 0.5;
export const MIN = 1;
export const MAX = 5;

/** Where a new goal starts: one full level up from now, rounded up to the next 0.5 and never over 5. With no score, nowhere. */
export function firstTarget(now: number | null): number | null {
  if (now == null) return null;
  const want = Math.ceil((Math.round(now * 10) / 10 + 1) / STEP - 1e-9) * STEP;
  return Math.min(MAX, Math.max(MIN, want));
}

/** One step up or down from `target`, kept between 1.0 and 5.0. With no `target`, starts from `firstTarget`. */
export function nextTarget(now: number | null, target: number | null, dir: 1 | -1): number | null {
  if (target == null) return firstTarget(now);
  return Math.min(MAX, Math.max(MIN, Math.round((target + dir * STEP) / STEP) * STEP));
}

/** The gap in words, from the coach's side: how far to go, or how far above the goal the team already is. */
export function gapWords(now: number, target: number): string {
  const d = Math.round((target - now) * 10) / 10;
  return d > 0 ? `${d.toFixed(1)} to go` : d < 0 ? `${Math.abs(d).toFixed(1)} above the goal` : 'at the goal';
}
