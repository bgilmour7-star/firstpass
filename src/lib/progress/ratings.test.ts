import { describe, expect, it } from 'vitest';
import { GROUP_IDS, allRated, areaAverages, ratingContext, validRatings } from './ratings';
import { groupLevelsFor } from './group-levels';
import { teamReport, type CoachScore, type Round } from './report';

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

  it('builds a ratings report: coach area averages, group averages, no change across methods', () => {
    const r1 = round('r1', '2026-11-01');
    const r2 = round('r2', '2026-12-01');
    const mixed = { ...score('r1', 'me', {}), answers: { Skating: [0, 2, 3, 0, 0] as [number, number, number, number, number] } };
    const oldReport = teamReport(r1, [mixed]);
    const a = all(2);
    const b = all(4);
    const rep = teamReport(r2, [score('r2', 'me', a), score('r2', 'kara', b), score('r2', 'pat', all(1), false)], oldReport);
    const skating = rep.attributes.find((x) => x.attribute === 'Skating')!;
    expect(skating.method).toBe('ratings');
    expect(skating.score).toBe(3);
    expect(skating.change).toBeNull(); // last round was scored with counts
    expect(skating.gap).toBe(2);
    expect(skating.coaches.map((c) => c.average)).toEqual([2, 4]);
    expect(skating.groups).toHaveLength(7);
    expect(skating.groups![0].score).toBe(3);
    const later = teamReport(round('r3', '2027-01-01'), [score('r3', 'me', all(5))], rep);
    expect(later.attributes.find((x) => x.attribute === 'Skating')!.change).toBe(2);
  });
  it('finishes only with all 15 rated', () => {
    expect(allRated({ ...all(3), [GROUP_IDS[3]]: 0 })).toBe(false);
  });
});
