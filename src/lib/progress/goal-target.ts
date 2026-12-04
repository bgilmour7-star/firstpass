// Goal targets are scores in 0.5 steps, from just above where the team is now up to 5.0 (decision 0065). Pure.

export const STEP = 0.5;
export const MAX = 5;

/** The smallest target above `now`, in 0.5 steps. Null when the team is already at the top or has no score. */
function above(raw: number | null): number | null {
  // The screen and the stored baseline show the score to one decimal, so a goal must clear that, not the raw average.
  const now = raw == null ? null : Math.round(raw * 10) / 10;
  if (now == null || now >= MAX) return null;
  return Math.min(MAX, Math.floor(now / STEP + 1e-9) * STEP + STEP);
}

/** Where a new goal starts: one full level up from now, rounded up to the next 0.5 and never over 5. */
export function firstTarget(now: number | null): number | null {
  const min = above(now);
  if (min == null || now == null) return null;
  const want = Math.ceil((Math.round(now * 10) / 10 + 1) / STEP - 1e-9) * STEP;
  return Math.min(MAX, Math.max(min, want));
}

/** One step up or down from `target`, kept between just above `now` and 5.0. With no `target`, returns the lowest. */
export function nextTarget(now: number | null, target: number | null, dir: 1 | -1): number | null {
  const min = above(now);
  if (min == null) return null;
  if (target == null) return min;
  return Math.min(MAX, Math.max(min, Math.round((target + dir * STEP) / STEP) * STEP));
}

/** The team's last practice still ahead in its calendar feed (YYYY-MM-DD), or '' when there is none. Never a guessed date. */
export function seasonEndFromCalendar(ice: { date: string; kind: string; cancelled: boolean; ignored: boolean }[], today: string): string {
  const dates = ice.filter((e) => e.kind === 'practice' && !e.cancelled && !e.ignored && e.date > today).map((e) => e.date);
  return dates.sort().at(-1) ?? '';
}
