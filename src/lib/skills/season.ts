import { practiceOver, type Checkin } from '../plans/checkin';
import type { Practice } from '../plans/schema';
import { spineOf, themes, type Theme, type ThemesDraft } from './themes';

// Where a team is in the season (build plan 16.3, decision 0059). A team stores only its starting point: a
// theme and the date it began. Everything after that is worked out from the practices that were run, so a
// missed practice never breaks the sequence (counted in practices, not dates) and nothing needs fixing up.

/** The numbers behind the advance rule. First guesses: real ice counts decide them. */
export const SEASON = {
  /** Skills practices on a theme before the next theme starts. */
  practicesPerTheme: 3,
  /** Early advance: this many skills practices in a row where enough kid groups were marked Ready... */
  readyStreak: 2,
  /** ...at least this many of the team's three groups (in any coach's check-in for that practice). */
  readyGroups: 2,
} as const;

export type SeasonStart = { theme: string; since: string };
export type SeasonPosition = {
  theme: Theme;
  /** 0-based phase and theme numbers along the spine. */
  phaseIndex: number;
  themeIndex: number;
  /** Skills practices run on this theme so far. */
  practices: number;
  /** The last practice had a "Too hard" flop, so the theme stays until one goes without. */
  heldBack: boolean;
  /** How the team reached the current theme from the one before: after the set count, or early because kids were ready. */
  arrived: 'start' | 'count' | 'early';
  /** True on the last theme once it has had its practices. */
  finished: boolean;
};

/** The themes in season order: phases in order, each phase's themes in their order. Any age group's set; U7's seed by default. */
export const themesInOrder = (set: ThemesDraft = themes): Theme[] => spineOf(set).flatMap((p) => p.themes as Theme[]);
export const seasonThemes: Theme[] = themesInOrder();

/**
 * The team's position now. `null` when the team has no start, or the start names a theme that no longer exists.
 * Only finished Skills practices on or after the start date count; scrimmage and shared-ice days don't move the season.
 */
export function seasonPosition(start: SeasonStart | null | undefined, practices: Practice[], checkins: Checkin[], now = new Date(), set: ThemesDraft = themes): SeasonPosition | null {
  if (!start) return null;
  const seasonThemes = themesInOrder(set);
  const phaseOrder = set.phases.map((p) => p.id);
  if (seasonThemes.length === 0) return null;
  let idx = seasonThemes.findIndex((t) => t.id === start.theme);
  if (idx < 0) return null;
  const ran = practices.filter((p) => p.type === 'skills' && p.date >= start.since && practiceOver(p, now)).sort((a, b) => a.date.localeCompare(b.date));
  let count = 0;
  let streak = 0;
  let held = false;
  let arrived: SeasonPosition['arrived'] = 'start';
  for (const p of ran) {
    const cs = checkins.filter((c) => c.practiceId === p.id);
    const ready = new Set(cs.flatMap((c) => c.ready)).size >= SEASON.readyGroups;
    held = cs.some((c) => c.marks.some((m) => m.rating === 'flop' && m.reasons.includes('too_hard')));
    count += 1;
    streak = ready ? streak + 1 : 0;
    if (held || idx >= seasonThemes.length - 1) continue;
    const early = streak >= SEASON.readyStreak;
    if (count >= SEASON.practicesPerTheme || early) {
      idx += 1;
      arrived = early && count < SEASON.practicesPerTheme ? 'early' : 'count';
      count = 0;
      streak = 0;
      held = false;
    }
  }
  const theme = seasonThemes[idx]!;
  return {
    theme,
    phaseIndex: phaseOrder.indexOf(theme.phase),
    themeIndex: idx,
    practices: count,
    heldBack: held,
    arrived,
    finished: idx === seasonThemes.length - 1 && count >= SEASON.practicesPerTheme,
  };
}

/** One tap for a mid-season team: start at the first theme of a phase. */
export function startOfPhase(phaseId: string, since: string, set: ThemesDraft = themes): SeasonStart | null {
  const first = set.themes.find((t) => t.phase === phaseId);
  return first ? { theme: first.id, since } : null;
}

