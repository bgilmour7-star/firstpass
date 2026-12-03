// Monthly skill group ratings (decision 0063). Pure: no storage. A rating is a whole number 1..5 for one skill group
// (a topic in the library); an area's score is the average of its groups' ratings.

import { ATTRIBUTES, type Attribute } from './levels';
import type { CoachScore, Round } from './report';
import { library } from '../skills/library';

export type Ratings = Record<string, number>;

export const GROUP_IDS: readonly string[] = library.topics.map((t) => t.id);

export const isRating = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 1 && (n as number) <= 5;

/** Only known groups with a whole 1..5 rating. */
export function validRatings(r: unknown): r is Ratings {
  if (!r || typeof r !== 'object' || Array.isArray(r)) return false;
  return Object.entries(r).every(([k, v]) => GROUP_IDS.includes(k) && isRating(v));
}

export const allRated = (r: Ratings) => GROUP_IDS.every((id) => isRating(r[id]));

const round1 = (x: number) => Math.round(x * 10) / 10;

/** Each area's average over its rated groups. An area with no rated group is left out. */
export function areaAverages(r: Ratings): Partial<Record<Attribute, number>> {
  const out: Partial<Record<Attribute, number>> = {};
  for (const a of ATTRIBUTES) {
    const xs = library.topics.filter((t) => t.area === a && isRating(r[t.id])).map((t) => r[t.id]);
    if (xs.length) out[a] = round1(xs.reduce((s, n) => s + n, 0) / xs.length);
  }
  return out;
}

/**
 * Context for the rating screen: this coach's own ratings last month, and all finished coaches' average last month.
 * Never the current round, so coaches rate on their own first (decision 0030, P2).
 */
export function ratingContext(rounds: Round[], scores: CoachScore[], userId: string, currentId: string): { mine: Ratings; avg: Record<string, number> } {
  const prev = rounds.find((r) => r.id !== currentId && scores.some((s) => s.roundId === r.id && s.finishedAt && s.ratings && Object.keys(s.ratings).length));
  if (!prev) return { mine: {}, avg: {} };
  const done = scores.filter((s) => s.roundId === prev.id && s.finishedAt && s.ratings);
  const avg: Record<string, number> = {};
  for (const id of GROUP_IDS) {
    const xs = done.map((s) => s.ratings![id]).filter(isRating);
    if (xs.length) avg[id] = round1(xs.reduce((a, n) => a + n, 0) / xs.length);
  }
  return { mine: done.find((s) => s.userId === userId)?.ratings ?? {}, avg };
}
