import { describe, expect, it } from 'vitest';
import { levelPos, ratingCounts, shade, sum } from './levelbar';

describe('levelPos', () => {
  it('puts a whole level in the middle of its slot and clamps outside 1 to 5', () => {
    expect(levelPos(1)).toBe(10);
    expect(levelPos(3)).toBe(50);
    expect(levelPos(5)).toBe(90);
    expect(levelPos(0)).toBe(10);
    expect(levelPos(7)).toBe(90);
  });
  it('moves evenly between levels', () => {
    expect(levelPos(2.5)).toBe(40);
  });
});

describe('ratingCounts', () => {
  it('counts skill groups at each level, rounding team averages and skipping unrated ones', () => {
    expect(ratingCounts([{ score: 3 }, { score: 2 }, { score: 3 }, { score: 4 }, { score: 3 }, { score: 3 }])).toEqual([0, 1, 4, 1, 0]);
    expect(ratingCounts([{ score: 2.5 }, { score: 2.4 }, { score: null }])).toEqual([0, 1, 1, 0, 0]);
    expect(ratingCounts([])).toEqual([0, 0, 0, 0, 0]);
  });
});

describe('shade', () => {
  it('is empty for none and steps up with share', () => {
    expect(shade(0, 12)).toBe(0);
    expect(shade(1, 12)).toBe(1);
    expect(shade(3, 12)).toBe(2);
    expect(shade(5, 12)).toBe(3);
    expect(shade(6, 12)).toBe(4);
    expect(shade(2, 0)).toBe(0);
  });
});

describe('sum', () => {
  it('adds counts', () => expect(sum([2, 6, 1, 2, 1])).toBe(12));
});
