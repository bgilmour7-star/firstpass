// The one way progress shows a spread across levels 1 to 5, whether a month was scored by skaters (kids at each
// level) or by skill group (skill groups at each level). Pure, so the shared bar and the trend row agree.

export type LevelCounts = [number, number, number, number, number];

/** Where a score sits across five equal level slots, as a percent from the left: level 3.0 is the middle of slot 3. */
export const levelPos = (score: number): number => ((Math.min(5, Math.max(1, score)) - 0.5) / 5) * 100;

/** How many skill groups sit at each level, each group's team average rounded to the nearest level. Unrated groups are left out. */
export function ratingCounts(groups: { score: number | null }[]): LevelCounts {
  const out: LevelCounts = [0, 0, 0, 0, 0];
  for (const g of groups) if (g.score != null) out[Math.min(5, Math.max(1, Math.round(g.score))) - 1]++;
  return out;
}

/** How dark a slot is drawn: 0 empty, then four steps by its share of everything counted. */
export function shade(count: number, total: number): 0 | 1 | 2 | 3 | 4 {
  if (count <= 0 || total <= 0) return 0;
  const share = count / total;
  return share < 0.15 ? 1 : share < 0.3 ? 2 : share < 0.5 ? 3 : 4;
}

export const sum = (c: readonly number[]) => c.reduce((s, n) => s + n, 0);
