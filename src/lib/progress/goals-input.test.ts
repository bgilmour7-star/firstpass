import { describe, expect, it } from 'vitest';
import { goalsInput } from './goals-input';

const ok = { goals: [{ attribute: 'Skating', targetScore: 3.5 }], byDate: '2027-05-08', remove: [] };

describe('goalsInput', () => {
  it('accepts goals at 0.5 steps, including at or below any score', () => {
    expect(goalsInput.safeParse(ok).success).toBe(true);
    expect(goalsInput.safeParse({ ...ok, goals: [{ attribute: 'Passing', targetScore: 1 }] }).success).toBe(true);
  });
  it('rejects a score off the 0.5 steps or outside 1 to 5', () => {
    for (const targetScore of [3.3, 0.5, 5.5, Number.NaN]) expect(goalsInput.safeParse({ ...ok, goals: [{ attribute: 'Skating', targetScore }] }).success).toBe(false);
  });
  it('rejects an unknown skill, a repeated skill and a bad date', () => {
    expect(goalsInput.safeParse({ ...ok, goals: [{ attribute: 'Fitness', targetScore: 3 }] }).success).toBe(false);
    expect(goalsInput.safeParse({ ...ok, goals: [{ attribute: 'Skating', targetScore: 3 }, { attribute: 'Skating', targetScore: 4 }] }).success).toBe(false);
    expect(goalsInput.safeParse({ ...ok, byDate: '05/08/2027' }).success).toBe(false);
  });
  it('allows removing a goal and rejects removing an unknown skill', () => {
    expect(goalsInput.safeParse({ ...ok, goals: [], remove: ['Shooting'] }).success).toBe(true);
    expect(goalsInput.safeParse({ ...ok, goals: [], remove: ['Fitness'] }).success).toBe(false);
  });
});
