import type { Practice } from './schema';

/** What kind of ice a practice is (decision 0059): a new plan copies from the last practice of the same type. */
export const PRACTICE_TYPES = ['skills', 'scrimmage', 'game', 'shared'] as const;
export type PracticeType = (typeof PRACTICE_TYPES)[number];
export const PRACTICE_TYPE_LABEL: Record<PracticeType, string> = { skills: 'Skills', scrimmage: 'Scrimmage', game: 'Game', shared: 'Shared ice' };

/** A scrimmage and a game have no drills to mark: they start from small-game blocks and check in with how it went. */
export const isScrimmageLike = (t: PracticeType) => t === 'scrimmage' || t === 'game';

const weekday = (date: string) => new Date(`${date}T12:00:00`).getDay();

/**
 * The type a new practice on `date` starts as: the one asked for, else the type of the latest earlier
 * practice on the same weekday (a team's Sunday stays a scrimmage), else Skills.
 */
export function typeFor(practices: Pick<Practice, 'date' | 'type'>[], date: string, asked?: PracticeType): PracticeType {
  if (asked) return asked;
  const sameDay = practices.filter((p) => p.date <= date && weekday(p.date) === weekday(date)).sort((a, b) => b.date.localeCompare(a.date))[0];
  return sameDay?.type ?? 'skills';
}

/** The practice a new plan of this type copies: the latest one on or before `date` of the same type. */
export function copySource<P extends Pick<Practice, 'date' | 'type'>>(practices: P[], date: string, type: PracticeType): P | undefined {
  return practices.filter((p) => p.date <= date && p.type === type).sort((a, b) => b.date.localeCompare(a.date))[0];
}
