import { describe, expect, it } from 'vitest';
import { expectedAt, goalScore, goalTarget, goalWords, kidsUp, nextMonth, pace, status, statusLine, type Goal } from './pace';
import { targetShares, timeShares, TARGET } from './ice-time';
import { ATTRIBUTES } from './levels';
import type { Block } from '../plans/schema';

const goal = (over: Partial<Goal> = {}): Goal => ({ id: 'g', attribute: 'Shooting', target: [0, 2, 6, 4, 0], byDate: '2027-03-15', baselineRoundId: 'oct', baselineScore: 2, setAt: '', ...over });

describe('goal score and words', () => {
  it('scores the target spread', () => {
    expect(goalScore([0, 2, 6, 4, 0])).toBe(3.2);
    expect(goalScore([0, 0, 6, 6, 0])).toBe(3.5);
  });
  it('says the goal in plain words', () => {
    expect(goalWords([0, 0, 6, 6, 0])).toBe('Nobody below level 3, and 6 of 12 at level 4');
    expect(goalWords([0, 0, 4, 6, 2])).toBe('Nobody below level 3, and 8 of 12 at level 4 or better');
    expect(goalWords([1, 5, 6, 0, 0])).toBe('6 of 12 at level 3');
  });
});

describe('pace', () => {
  const from = { score: 2.0, date: '2026-10-01' };
  const to = { score: 3.0, date: '2027-03-01' };
  it('draws a straight line from the baseline to the goal', () => {
    expect(expectedAt(from, to, '2026-10-01')).toBe(2);
    expect(expectedAt(from, to, '2026-12-16')).toBeCloseTo(2.5, 1);
    expect(expectedAt(from, to, '2027-06-01')).toBe(3);
  });
  it('is on pace within 0.1, ahead from 0.2, else behind', () => {
    expect(status(2.2, 2.2, to, '2026-11-01')).toBe('on-pace');
    expect(status(2.1, 2.2, to, '2026-11-01')).toBe('on-pace');
    expect(status(2.4, 2.2, to, '2026-11-01')).toBe('ahead');
    expect(status(2.0, 2.2, to, '2026-11-01')).toBe('behind');
  });
  it('says reached or short at the date, and reached early', () => {
    expect(status(3.0, 3.0, to, '2027-03-01')).toBe('reached');
    expect(status(2.7, 3.0, to, '2027-03-01')).toBe('short');
    expect(status(3.1, 2.4, to, '2026-12-01')).toBe('reached');
    // A March 15 goal: the March report (dated the 1st) settles it.
    expect(status(2.7, 2.9, { score: 3.0, date: '2027-03-15' }, '2027-03-01')).toBe('short');
  });
  it('turns the line into kids for next month', () => {
    expect(kidsUp(2.1, 2.4, 12)).toBe(4);
    expect(kidsUp(2.6, 2.4, 12)).toBe(0);
    expect(nextMonth('2026-12-01')).toBe('2027-01-01');
  });
  it('puts it together: the canvas case, Shooting behind in November', () => {
    const p = pace(goal({ target: [0, 0, 6, 6, 0], byDate: '2027-03-01' }), { month: '2026-10-01', score: 2.0 }, { month: '2026-11-01', score: 2.1 }, 12);
    expect(p.target).toBe(3.5);
    expect(p.expected).toBe(2.3);
    expect(p.status).toBe('behind');
    expect(p.next).toBe(6);
  });
});

describe('ice time', () => {
  const byId = new Map([
    ['skate', { focus: [{ attribute: 'Skating' as const, level: 2 as const, why: '' }] }],
    ['shoot', { focus: [{ attribute: 'Shooting' as const, level: 2 as const, why: '' }, { attribute: 'Effort & fun' as const, level: 1 as const, why: '' }] }],
  ]);
  const b = (drillId: string, minutes: number): Block => ({ id: drillId, kind: 'drill', drillId, minutes, levels: [1] });
  it('counts Main fully and Some at half, activities not at all', () => {
    const s = timeShares([{ blocks: [b('skate', 10), b('shoot', 10), { id: 'w', kind: 'activity', activity: 'water', title: 'Water', minutes: 5, note: '' }] }], byId);
    expect(s.Skating).toBeCloseTo(0.4);
    expect(s.Shooting).toBeCloseTo(0.4);
    expect(s['Effort & fun']).toBeCloseTo(0.2);
  });
  it('gives goals more share, keeps every skill at 10% or more, and adds up to 100%', () => {
    const even = targetShares([]);
    expect(even.Skating).toBeCloseTo(1 / 7);
    const t = targetShares([{ attribute: 'Shooting', gap: 0.9, behind: true }, { attribute: 'Skating', gap: 0.8, behind: false }]);
    expect(t.Shooting).toBeGreaterThan(t.Skating);
    expect(t.Skating).toBeGreaterThan(t.Passing);
    for (const a of ATTRIBUTES) expect(t[a]).toBeGreaterThanOrEqual(TARGET.floor - 1e-9);
    expect(ATTRIBUTES.reduce((x, a) => x + t[a], 0)).toBeCloseTo(1);
    const big = targetShares([{ attribute: 'Shooting', gap: 3, behind: true }, { attribute: 'Skating', gap: 3, behind: true }, { attribute: 'Passing', gap: 3, behind: true }]);
    for (const a of ATTRIBUTES) expect(big[a]).toBeGreaterThanOrEqual(TARGET.floor - 1e-9);
    expect(ATTRIBUTES.reduce((x, a) => x + big[a], 0)).toBeCloseTo(1);
  });
  it('with a goal on every skill, still adds up to 1, keeps the floor and favours the biggest gaps (decision 0031)', () => {
    const t = targetShares([
      { attribute: 'Skating', gap: 0.7, behind: false },
      { attribute: 'Puck control', gap: 1.0, behind: false },
      { attribute: 'Passing', gap: 1.2, behind: true },
      { attribute: 'Shooting', gap: 1.4, behind: true },
      { attribute: 'Checking', gap: 0.6, behind: false },
      { attribute: 'Game sense', gap: 1.0, behind: false },
      { attribute: 'Effort & fun', gap: 0.8, behind: false },
    ]);
    expect(Object.values(t).reduce((a, b) => a + b, 0)).toBeCloseTo(1, 6);
    for (const v of Object.values(t)) expect(v).toBeGreaterThanOrEqual(TARGET.floor - 1e-9);
    expect(t.Shooting).toBeGreaterThan(t.Passing);
    expect(t.Passing).toBeGreaterThan(t['Puck control']);
    expect(t['Puck control']).toBeGreaterThan(t.Skating);
  });
});

import { goalsView } from './goals-view';
describe('goals view', () => {
  it('gives no status from a report older than the goal', () => {
    const rounds = [
      { id: 'nov', teamId: 't', month: '2026-11-01', openedAt: '', closedAt: null, levelsVersion: '', skaters: 12 },
      { id: 'oct', teamId: 't', month: '2026-10-01', openedAt: '', closedAt: '', levelsVersion: '', skaters: 12 },
    ];
    // This coach finished October only; the goal was set from November.
    const scores = [{ roundId: 'oct', userId: 'u', name: 'Sam', answers: { Shooting: [5, 6, 1, 0, 0] as [number, number, number, number, number] }, done: [], noChange: [], startedAt: '', finishedAt: 'x', seconds: null }];
    const v = goalsView([goal({ baselineRoundId: 'nov', baselineScore: 2.4 })], rounds, scores, 'u', [], new Map(), '2026-11-20');
    expect(v.goals[0].status).toBeNull();
    expect(v.goals[0].now).toBeNull();
  });
});

describe('goals set as a target score (decision 0065)', () => {
  const g = goal({ target: null, targetScore: 3.5, baselineScore: 2.5, byDate: '2027-03-01' });
  it('reads the target from the score, falling back to the old spread', () => {
    expect(goalTarget(g)).toBe(3.5);
    expect(goalTarget(goal())).toBe(3.2);
  });
  it('paces on scores and names no kids when the round keeps no counts', () => {
    const p = pace(g, { month: '2026-12-01', score: 2.5 }, { month: '2027-01-01', score: 2.6 }, 0);
    expect(p.target).toBe(3.5);
    expect(p.next).toBeNull();
    expect(p.nextExpected).not.toBeNull();
    expect(p.status).toBe('behind');
  });
  it('still counts kids on an older round that has them', () => {
    const p = pace(goal(), { month: '2026-10-01', score: 2 }, { month: '2026-11-01', score: 2 }, 12);
    expect(p.next).toBeGreaterThan(0);
  });
});

describe('a goal at or below the score (decision 0071)', () => {
  const g = goal({ target: null, targetScore: 3, baselineScore: 4, byDate: '2027-03-15' });
  it('is reached at once, and falls behind if the score drops under it', () => {
    expect(pace(g, { month: '2026-12-01', score: 4 }, { month: '2026-12-01', score: 4 }, 0).status).toBe('reached');
    expect(pace(g, { month: '2026-12-01', score: 4 }, { month: '2027-01-01', score: 4.4 }, 0).status).toBe('reached');
    expect(pace(g, { month: '2026-12-01', score: 4 }, { month: '2027-03-01', score: 2.6 }, 0).status).toBe('short');
  });
});


describe('statusLine', () => {
  it('says how far to go, or how far past the goal', () => {
    expect(statusLine('on-pace', 3.4, 4.5)).toBe('On pace · 1.1 to go');
    expect(statusLine('behind', 2.4, 3.5)).toBe('Behind · 1.1 to go');
    expect(statusLine('reached', 4.4, 3)).toBe('Above the goal · by 1.4');
    expect(statusLine('reached', 3, 3)).toBe('Goal reached');
    expect(statusLine(null, null, 3)).toBe('Not scored yet');
  });
});
