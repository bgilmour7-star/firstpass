import { describe, expect, it } from 'vitest';
import { PRACTICE_TYPES, copySource, isScrimmageLike, typeFor } from './practice-type';
import { gameBlocks, practiceSchema, scrimmageBlocks, totalMinutes } from './schema';

// 2026-11-28 is a Saturday, 2026-11-29 a Sunday.
const p = (date: string, type: 'skills' | 'scrimmage' | 'shared') => ({ date, type });

describe('practice type', () => {
  it('a plan saved before types existed is a skills practice', () => {
    const parsed = practiceSchema.parse({ id: 'a', teamId: 't', date: '2026-11-28', startTime: '17:45', minutes: 60, ice: 'half', status: 'draft', blocks: [] });
    expect(parsed.type).toBe('skills');
  });

  it("Sunday's new plan copies the last scrimmage, not Saturday's skills plan", () => {
    const before = [p('2026-11-29', 'scrimmage'), p('2026-11-28', 'skills')];
    expect(typeFor(before, '2026-12-06')).toBe('scrimmage');
    expect(copySource(before, '2026-12-06', 'scrimmage')).toBe(before[0]);
    expect(copySource(before, '2026-12-05', 'skills')).toBe(before[1]);
  });

  it('an asked-for type wins, and a new weekday starts as skills', () => {
    expect(typeFor([p('2026-11-29', 'scrimmage')], '2026-12-06', 'shared')).toBe('shared');
    expect(typeFor([p('2026-11-29', 'scrimmage')], '2026-12-03')).toBe('skills');
    expect(typeFor([], '2026-12-03')).toBe('skills');
  });

  it('copies only from the same type, and never from the future', () => {
    const before = [p('2026-12-10', 'scrimmage'), p('2026-11-29', 'skills')];
    expect(copySource(before, '2026-12-06', 'scrimmage')).toBeUndefined();
    expect(copySource(before, '2026-12-06', 'skills')).toBe(before[1]);
  });

  it('a first scrimmage is mostly game time and fits the practice', () => {
    const blocks = scrimmageBlocks(60);
    expect(totalMinutes(blocks)).toBe(60);
    expect(blocks.some((b) => b.kind === 'activity' && b.activity === 'scrimmage' && b.minutes >= 40)).toBe(true);
  });
});

describe('game type', () => {
  it('is a type of its own and scrimmage-like for the check-in', () => {
    expect(PRACTICE_TYPES).toContain('game');
    expect(isScrimmageLike('game')).toBe(true);
    expect(isScrimmageLike('scrimmage')).toBe(true);
    expect(isScrimmageLike('skills')).toBe(false);
  });
  it('starts as a warm-up, the game and a wrap-up that fill the time', () => {
    const b = gameBlocks(60);
    expect(b.map((x) => (x.kind === 'activity' ? x.title : x.kind))).toEqual(['Warm-up', 'Game', 'Wrap-up & shout-outs']);
    expect(totalMinutes(b)).toBe(60);
  });
});
