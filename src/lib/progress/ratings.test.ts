import { describe, expect, it } from 'vitest';
import { GROUP_IDS, allRated, areaAverages, ratingContext, validRatings } from './ratings';
import { groupLevelsFor } from './group-levels';
import type { CoachScore, Round } from './report';

const round = (id: string, month: string): Round => ({
  id,
  teamId: 't',
  month,
  openedAt: month,
  closedAt: null,
  levelsVersion: 'v',
  skaters: 0,
});
const score = (roundId: string, userId: string, ratings: Record<string, number>, finished = true): CoachScore => ({
  roundId,
  userId,
  name: userId,
  answers: {},
  ratings,
  done: [],
  noChange: [],
  startedAt: '',
  finishedAt: finished ? 'x' : null,
  seconds: 0,
});
const all = (n: number) => Object.fromEntries(GROUP_IDS.map((id) => [id, n]));

describe('ratings', () => {
  it('has 15 skill groups, each with five level lines for U7', () => {
    expect(GROUP_IDS).toHaveLength(15);
    const set = groupLevelsFor('U7')!;
    for (const id of GROUP_IDS) expect(set.lines[id], id).toHaveLength(5);
    expect(groupLevelsFor('U9')).toBeNull();
  });
  it('accepts whole 1..5 ratings for known groups only', () => {
    expect(validRatings({ [GROUP_IDS[0]]: 3 })).toBe(true);
    expect(validRatings({ [GROUP_IDS[0]]: 0 })).toBe(false);
    expect(validRatings({ [GROUP_IDS[0]]: 2.5 })).toBe(false);
    expect(validRatings({ tp_nope00: 3 })).toBe(false);
    expect(allRated(all(3))).toBe(true);
    expect(allRated({ [GROUP_IDS[0]]: 3 })).toBe(false);
  });
  it('averages an area over its groups', () => {
    const r = all(3);
    r[GROUP_IDS[0]] = 5; // Balance and stance, one of seven Skating groups
    expect(areaAverages(r).Skating).toBe(3.3);
    expect(areaAverages({})).toEqual({});
  });
  it('shows last month only: own ratings and the finished coaches’ average', () => {
    const rounds = [round('r2', '2026-12-01'), round('r1', '2026-11-01')];
    const scores = [score('r1', 'me', all(2)), score('r1', 'kara', all(3)), score('r1', 'pat', all(5), false), score('r2', 'kara', all(5))];
    const c = ratingContext(rounds, scores, 'me', 'r2');
    expect(c.mine[GROUP_IDS[0]]).toBe(2);
    expect(c.avg[GROUP_IDS[0]]).toBe(2.5);
    expect(ratingContext(rounds.slice(0, 1), scores, 'me', 'r2')).toEqual({
      mine: {},
      avg: {},
    });
  });
});
