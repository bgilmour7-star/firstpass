import { describe, expect, it } from 'vitest';
import { library } from '../skills/library';
import { monthlyMinutes, practiceMinutes, type DrillTags, type PlanForMinutes } from './drill-minutes';

const topic = (name: string) => library.topics.find((t) => t.name === name)!.id;
const STOP = topic('Stopping');
const PUCK = topic('Moving puck control');
const PASS = topic('Passing and receiving');
const SHOT = topic('Shots');
const CHECK = topic('Stick checks');
const WIN = topic('Winning the puck');

const tags = (...ids: string[]): DrillTags => ({ topics: ids.map((topic) => ({ topic, level: 2 as const })) });
const DRILLS = new Map<string, DrillTags>([
  ['stopping', tags(STOP)],
  ['puck-pass', tags(PUCK, PASS)], // two skills
  ['checks', tags(CHECK, WIN)], // two groups, one skill
  ['shoot', tags(SHOT)],
  ['untagged', { topics: [] }],
]);

const drill = (id: string, drillId: string, minutes: number) => ({ id, kind: 'drill' as const, drillId, minutes, levels: [1] });
const activity = (id: string, minutes: number) => ({ id, kind: 'activity' as const, title: 'Water', minutes }) as never;
const plan = (id: string, date: string, blocks: unknown[], startTime = '17:00', minutes = 60): PlanForMinutes => ({ id, date, startTime, minutes, blocks: blocks as PlanForMinutes['blocks'] });
const skip = (practiceId: string, blockId: string) => ({ practiceId, editor: 'a', savedAt: '2026-12-02T01:00:00Z', marks: [{ key: blockId, drillId: 'x', rating: 'skipped' as const, reasons: [] }] });
const AFTER = new Date('2026-12-20T20:00:00Z');

describe('practiceMinutes', () => {
  it('counts a drill in full toward every skill group and each skill it reaches', () => {
    const m = practiceMinutes(plan('p', '2026-12-01', [drill('b1', 'puck-pass', 10)]), DRILLS);
    expect(m.byGroup).toEqual({ [PUCK]: 10, [PASS]: 10 });
    expect(m.bySkill['Puck control']).toBe(10);
    expect(m.bySkill['Passing']).toBe(10);
    // skill minutes add up to more than the drill minutes: drill minutes, not practice time
    expect(Object.values(m.bySkill).reduce((a, b) => a + b, 0)).toBe(20);
    expect(m.drillMinutes).toBe(10);
  });

  it('counts a skill once when a drill has two groups in it', () => {
    const m = practiceMinutes(plan('p', '2026-12-01', [drill('b1', 'checks', 10)]), DRILLS);
    expect(m.byGroup).toEqual({ [CHECK]: 10, [WIN]: 10 });
    expect(m.bySkill['Checking']).toBe(10);
    expect(m.drills[0].skills).toEqual(['Checking']);
  });

  it('leaves out skipped blocks and lists them', () => {
    const m = practiceMinutes(plan('p', '2026-12-01', [drill('b1', 'stopping', 10), drill('b2', 'shoot', 10)]), DRILLS, new Set(['b2']));
    expect(m.bySkill['Shooting']).toBe(0);
    expect(m.skipped).toEqual([{ blockId: 'b2', drillId: 'shoot', minutes: 10 }]);
    expect(m.drillMinutes).toBe(10);
  });

  it('ignores activities and empty drill blocks, and keeps untagged minutes apart', () => {
    const m = practiceMinutes(plan('p', '2026-12-01', [activity('a', 5), drill('b1', '', 10), drill('b2', 'untagged', 7)]), DRILLS);
    expect(m.drills.map((d) => d.drillId)).toEqual(['untagged']);
    expect(m.drillMinutes).toBe(7);
    expect(m.untaggedMinutes).toBe(7);
    expect(Object.values(m.bySkill).every((v) => v === 0)).toBe(true);
  });

  it('gives a rotation drill a station per group, and an older rotation each station its drill', () => {
    const stations = [{ station: 'A', drillId: null, coach: '' }, { station: 'B', drillId: null, coach: '' }, { station: 'C', drillId: null, coach: '' }];
    const rot = { id: 'r', kind: 'rotation', minutes: 4, drillId: 'stopping', stations, drop: [] };
    expect(practiceMinutes(plan('p', '2026-12-01', [rot]), DRILLS, new Set(), 3).bySkill['Skating']).toBe(12);
    expect(practiceMinutes(plan('p', '2026-12-01', [rot]), DRILLS, new Set(), 2).bySkill['Skating']).toBe(8);
    const old = { id: 'r2', kind: 'rotation', minutes: 5, drillId: null, stations: [{ station: 'A', drillId: 'shoot', coach: '' }, { station: 'B', drillId: 'stopping', coach: '' }], drop: [] };
    const m = practiceMinutes(plan('p', '2026-12-01', [old]), DRILLS, new Set(), 3);
    expect(m.bySkill['Shooting']).toBe(5);
    expect(m.bySkill['Skating']).toBe(5);
  });
});

describe('monthlyMinutes', () => {
  const plans = [
    plan('p1', '2026-11-28', [drill('a', 'stopping', 10)]),
    plan('p2', '2026-12-01', [drill('a', 'stopping', 10), drill('b', 'shoot', 15)]),
    plan('p3', '2026-12-08', [drill('a', 'puck-pass', 10), drill('b', 'shoot', 10)]),
  ];

  it('groups by month, oldest first, and adds practices up', () => {
    const r = monthlyMinutes(plans, [], DRILLS, { now: AFTER });
    expect(r.map((m) => m.month)).toEqual(['2026-11', '2026-12']);
    const dec = r[1];
    expect(dec.practiceCount).toBe(2);
    expect(dec.bySkill['Shooting']).toBe(25);
    expect(dec.bySkill['Skating']).toBe(10);
    expect(dec.drillMinutes).toBe(45);
    expect(dec.byGroup[SHOT]).toBe(25);
  });

  it('takes skipped drills out using the check-ins, and lists them on the practice', () => {
    const r = monthlyMinutes(plans, [skip('p2', 'b')], DRILLS, { now: AFTER });
    const dec = r[1];
    expect(dec.bySkill['Shooting']).toBe(10);
    expect(dec.practices[0].skipped).toEqual([{ blockId: 'b', drillId: 'shoot', minutes: 15 }]);
  });

  it('does not count a practice whose every block was skipped', () => {
    const r = monthlyMinutes([plans[0]], [skip('p1', 'a')], DRILLS, { now: AFTER });
    expect(r).toEqual([]);
  });

  it('leaves out a month with nothing to count rather than reporting zero', () => {
    const r = monthlyMinutes([plan('p', '2026-12-08', [activity('a', 10)])], [], DRILLS, { now: AFTER });
    expect(r[0].practiceCount).toBe(1);
    expect(r[0].drillMinutes).toBe(0);
    expect(monthlyMinutes([], [], DRILLS, { now: AFTER })).toEqual([]);
  });

  it('counts a practice only once its ice time is over, in Vancouver time', () => {
    const p = plan('p', '2026-12-01', [drill('a', 'stopping', 10)], '17:00', 60);
    // B.C. is UTC-7 all year since 2026-11-01. 17:59 on Dec 1 is 00:59Z on Dec 2: still on the ice
    expect(monthlyMinutes([p], [], DRILLS, { now: new Date('2026-12-02T00:59:00Z') })).toEqual([]);
    expect(monthlyMinutes([p], [], DRILLS, { now: new Date('2026-12-02T01:01:00Z') })).toHaveLength(1);
    // 23:30 on Nov 30 in Vancouver is already Dec 1 in UTC: a Dec 1 practice has not happened
    expect(monthlyMinutes([p], [], DRILLS, { now: new Date('2026-12-01T06:30:00Z') })).toEqual([]);
  });

  it('uses the date written on the plan for the month, not the time it ended', () => {
    const late = plan('p', '2026-11-30', [drill('a', 'stopping', 10)], '23:00', 60);
    const r = monthlyMinutes([late], [], DRILLS, { now: AFTER });
    expect(r.map((m) => m.month)).toEqual(['2026-11']);
  });
});
