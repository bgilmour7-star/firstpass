import { describe, expect, it } from 'vitest';
import { firstTarget, gapWords, nextTarget } from './goal-target';

describe('goal targets', () => {
  it('starts one level up, in 0.5 steps, never over 5', () => {
    expect(firstTarget(2.4)).toBe(3.5);
    expect(firstTarget(2.5)).toBe(3.5);
    expect(firstTarget(3.0)).toBe(4);
    expect(firstTarget(4.2)).toBe(5);
    expect(firstTarget(4.8)).toBe(5);
    expect(firstTarget(5)).toBe(5);
  });
  it('has no start without a score', () => {
    expect(firstTarget(null)).toBeNull();
    expect(nextTarget(null, null, 1)).toBeNull();
  });
  it('steps 0.5 anywhere from 1 to 5, including at or below the score (decision 0071)', () => {
    expect(nextTarget(2.4, 3.5, 1)).toBe(4);
    expect(nextTarget(2.4, 3.5, -1)).toBe(3);
    expect(nextTarget(2.4, 2.5, -1)).toBe(2);
    expect(nextTarget(4, 3.5, -1)).toBe(3);
    expect(nextTarget(4.5, 5, 1)).toBe(5);
    expect(nextTarget(1, 1, -1)).toBe(1);
    expect(nextTarget(3, null, 1)).toBe(4);
  });
  it('says the gap from the coach’s side', () => {
    expect(gapWords(3, 4)).toBe('1.0 to go');
    expect(gapWords(4, 3)).toBe('1.0 above the goal');
    expect(gapWords(3.5, 3.5)).toBe('at the goal');
  });
});
