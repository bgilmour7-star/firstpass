import { describe, expect, it } from 'vitest';
import type { Checkin } from '../plans/checkin';
import type { Practice } from '../plans/schema';
import { SEASON, seasonPosition, seasonThemes, startOfPhase } from './season';
import { themes } from './themes';

const NOW = new Date('2027-03-01T12:00:00');
const prac = (n: number, type: Practice['type'] = 'skills'): Practice => ({ id: `p${n}`, teamId: 't', date: `2026-12-${String(n).padStart(2, '0')}`, startTime: '17:45', minutes: 60, ice: 'half', status: 'done', blocks: [], attendance: null, type });
const checkin = (n: number, o: Partial<Pick<Checkin, 'ready'>> & { hard?: boolean } = {}): Checkin => ({
  practiceId: `p${n}`, teamId: 't', userId: 'u', editor: 'e', savedAt: '', overall: 'ok', steam: 'no', steamFrom: null, note: '', ready: o.ready ?? [],
  marks: o.hard ? [{ key: 'b', drillId: 'd', rating: 'flop', reasons: ['too_hard'] }] : [],
});
const start = { theme: seasonThemes[0]!.id, since: '2026-12-01' };
const at = (ps: Practice[], cs: Checkin[] = []) => seasonPosition(start, ps, cs, NOW)!;

describe('season position', () => {
  it('has no position without a start', () => {
    expect(seasonPosition(null, [prac(2)], [], NOW)).toBeNull();
    expect(seasonPosition({ theme: 'th_zzzzzz', since: '2026-12-01' }, [], [], NOW)).toBeNull();
  });

  it('stays on the first theme before any practice, and counts practices after it starts', () => {
    expect(at([]).themeIndex).toBe(0);
    expect(at([prac(2), prac(3)]).practices).toBe(2);
  });

  it('moves on after the set number of skills practices', () => {
    const ps = Array.from({ length: SEASON.practicesPerTheme }, (_, i) => prac(i + 2));
    const pos = at(ps);
    expect(pos.themeIndex).toBe(1);
    expect(pos.practices).toBe(0);
    expect(pos.arrived).toBe('count');
  });

  it('moves on early when two practices in a row had two groups ready', () => {
    const ps = [prac(2), prac(3)];
    const cs = [checkin(2, { ready: ['Sharks', 'Bears'] }), checkin(3, { ready: ['Bears', 'Eagles'] })];
    const pos = at(ps, cs);
    expect(pos.themeIndex).toBe(1);
    expect(pos.arrived).toBe('early');
  });

  it('a practice without enough ready groups breaks the early streak', () => {
    const ps = [prac(2), prac(3)];
    const cs = [checkin(2, { ready: ['Sharks', 'Bears'] }), checkin(3, { ready: ['Sharks'] })];
    expect(at(ps, cs).themeIndex).toBe(0);
  });

  it('is held back by a Too hard flop until a practice goes without one', () => {
    const ps = [prac(2), prac(3), prac(4), prac(5)];
    const held = at(ps.slice(0, 3), [checkin(4, { hard: true })]);
    expect(held.themeIndex).toBe(0);
    expect(held.heldBack).toBe(true);
    expect(at(ps, [checkin(4, { hard: true })]).themeIndex).toBe(1);
  });

  it('a missed week changes nothing: only practices that were run count', () => {
    const dense = at([prac(2), prac(3), prac(4)]);
    const spread = at([prac(2), prac(9), prac(30)]);
    expect(spread.themeIndex).toBe(dense.themeIndex);
  });

  it('scrimmage and shared-ice days, practices before the start and unfinished ones do not count', () => {
    expect(at([prac(2, 'scrimmage'), prac(3, 'shared'), prac(4, 'scrimmage')]).practices).toBe(0);
    expect(seasonPosition({ ...start, since: '2026-12-10' }, [prac(2), prac(3)], [], NOW)!.practices).toBe(0);
    expect(seasonPosition(start, [{ ...prac(2), date: '2027-06-01' }], [], NOW)!.practices).toBe(0);
  });

  it('stops on the last theme and reports the season finished', () => {
    const ps = Array.from({ length: 80 }, (_, i) => ({ ...prac(2), id: `x${i}`, date: `2027-01-${String((i % 28) + 1).padStart(2, '0')}` }));
    const last = seasonPosition({ theme: seasonThemes[seasonThemes.length - 2]!.id, since: '2026-12-01' }, ps, [], NOW)!;
    expect(last.themeIndex).toBe(seasonThemes.length - 1);
    expect(last.finished).toBe(true);
  });

  it('a mid-season team starts at the first theme of the phase it picks', () => {
    const phase = themes.phases[2]!;
    const s = startOfPhase(phase.id, '2026-12-01')!;
    expect(seasonThemes.find((t) => t.id === s.theme)!.phase).toBe(phase.id);
    expect(seasonPosition(s, [], [], NOW)!.phaseIndex).toBe(2);
  });
});

describe('season on another age group set', () => {
  it('runs on the set it is given, not the U7 file', async () => {
    const { startOfPhase, seasonPosition } = await import('./season');
    const set = { version: 1 as const, draft: false, phases: [{ id: 'ph_aaaaaa', name: 'One' }], themes: [{ id: 'th_aaaaaa', phase: 'ph_aaaaaa', skills: [themes.themes[0]!.skills[0]!], name: 'A', teaches: 'a' }, { id: 'th_bbbbbb', phase: 'ph_aaaaaa', skills: [themes.themes[1]!.skills[0]!], name: 'B', teaches: 'b' }] };
    const start = startOfPhase('ph_aaaaaa', '2026-12-01', set);
    expect(start?.theme).toBe('th_aaaaaa');
    expect(seasonPosition(start, [], [], new Date(), set)?.theme.name).toBe('A');
    expect(seasonPosition({ theme: themes.themes[0]!.id, since: '2026-12-01' }, [], [], new Date(), set)).toBeNull();
  });
});
