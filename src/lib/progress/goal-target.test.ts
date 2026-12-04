import { describe, expect, it } from 'vitest';
import { firstTarget, nextTarget } from './goal-target';

describe('goal targets', () => {
  it('starts one level up, in 0.5 steps, never over 5', () => {
    expect(firstTarget(2.4)).toBe(3.5);
    expect(firstTarget(2.5)).toBe(3.5);
    expect(firstTarget(3.0)).toBe(4);
    expect(firstTarget(4.2)).toBe(5);
    expect(firstTarget(4.8)).toBe(5);
  });
  it('clears the score as shown, to one decimal', () => {
    expect(nextTarget(2.96, null, 1)).toBe(3.5);
    expect(firstTarget(2.96)).toBe(4);
    expect(nextTarget(4.97, null, 1)).toBeNull();
  });
  it('has no goal for a team at the top or without a score', () => {
    expect(firstTarget(5)).toBeNull();
    expect(firstTarget(null)).toBeNull();
  });
  it('steps 0.5 and stays between just above now and 5', () => {
    expect(nextTarget(2.4, 3.5, 1)).toBe(4);
    expect(nextTarget(2.4, 3.5, -1)).toBe(3);
    expect(nextTarget(2.4, 2.5, -1)).toBe(2.5);
    expect(nextTarget(2.5, 3, -1)).toBe(3);
    expect(nextTarget(4.5, 5, 1)).toBe(5);
    expect(nextTarget(3, null, 1)).toBe(3.5);
  });
});

import { seasonEndFromCalendar } from './goal-target';
describe('season end from the calendar', () => {
  const e = (date: string, kind = 'practice', cancelled = false, ignored = false) => ({ date, kind, cancelled, ignored });
  it('is the last practice ahead, skipping games, cancelled and ignored ones', () => {
    expect(seasonEndFromCalendar([e('2026-12-10'), e('2027-03-12'), e('2027-03-20', 'game'), e('2027-03-25', 'practice', true), e('2027-04-01', 'practice', false, true)], '2026-12-04')).toBe('2027-03-12');
  });
  it('is empty with no calendar or nothing ahead, never a guess', () => {
    expect(seasonEndFromCalendar([], '2026-12-04')).toBe('');
    expect(seasonEndFromCalendar([e('2026-11-01')], '2026-12-04')).toBe('');
  });
});
