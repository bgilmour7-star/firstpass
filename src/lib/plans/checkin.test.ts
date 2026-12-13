import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { drillSchema, type Drill } from '../drills/schema';
import { asRun, checkinInput, checkinStatus, cleanMarks, effectiveSkips, practiceOver, rateUnits, summarize, type Checkin } from './checkin';
import type { Block, Team } from './schema';

const dir = join(__dirname, '../../../content/drills');
const drills: Drill[] = readdirSync(dir).map((f) => drillSchema.parse(JSON.parse(readFileSync(join(dir, f), 'utf8'))));
const byId = new Map(drills.map((d) => [d.id, d]));
const team: Pick<Team, 'groups'> = { groups: [{ group: 'Eagles', skaters: 4 }, { group: 'Bears', skaters: 4 }, { group: 'Sharks', skaters: 4 }] };
const blocks: Block[] = [
  { id: 'a', kind: 'drill', drillId: 'airplanes', minutes: 6, levels: [1] },
  { id: 'w', kind: 'activity', activity: 'water', title: 'Water', minutes: 2, note: '' },
  { id: 'r', kind: 'rotation', drillId: 'rotation-backwards-day', minutes: 6, stations: [{ station: 'A', drillId: null, coach: '' }, { station: 'B', drillId: null, coach: '' }, { station: 'C', drillId: null, coach: '' }], drop: [] },
  { id: 'g', kind: 'drill', drillId: 'game-garbage-trucks', minutes: 8, levels: [1] },
];
const p = { blocks, startTime: '18:00', attendance: null };
const base: Omit<Checkin, 'userId' | 'editor' | 'marks'> = { overall: null, steam: null, steamFrom: null, ready: [], note: '', practiceId: 'p', teamId: 't', savedAt: '' };

describe('check-in', () => {
  it('rates drills and each rotation zone, never water', () => {
    const u = rateUnits(p, team, byId);
    expect(u.map((x) => x.key)).toEqual(['a', 'r:A', 'r:B', 'r:C', 'g']);
    expect(u.map((x) => x.time)).toEqual(['6:00', '6:08', '6:14', '6:20', '6:26']);
    expect(u[1].name).toBe('Walk backwards');
  });

  it('drops marks that do not match the plan, and reasons on a Big hit', () => {
    const u = rateUnits(p, team, byId);
    const m = cleanMarks([{ key: 'g', drillId: 'x', rating: 'hit', reasons: ['waiting'] }, { key: 'nope', drillId: 'x', rating: 'flop', reasons: [] }], u);
    expect(m).toEqual([{ key: 'g', drillId: 'game-garbage-trucks', rating: 'hit', reasons: [] }]);
  });

  it('merges coaches without averaging, and finds the earliest lost steam', () => {
    const u = rateUnits(p, team, byId);
    const me: Checkin = { ...base, userId: 'me', editor: 'Brett', steam: 'bored', steamFrom: 'r:B', ready: ['Eagles'], marks: [{ key: 'g', drillId: 'game-garbage-trucks', rating: 'hit', reasons: [] }, { key: 'a', drillId: 'airplanes', rating: 'flop', reasons: ['waiting'] }] };
    const kara: Checkin = { ...base, userId: 'k', editor: 'Kara', steam: 'tired', steamFrom: 'r:A', marks: [{ key: 'a', drillId: 'airplanes', rating: 'hit', reasons: [] }] };
    const earlier: Checkin[] = [{ ...base, practiceId: 'old', userId: 'me', editor: 'Brett', marks: [{ key: 'z', drillId: 'game-garbage-trucks', rating: 'hit', reasons: [] }] }];
    const s = summarize([me, kara], u, earlier);
    expect(s.split.map((x) => x.key)).toEqual(['a']);
    expect(s.hits.map((x) => x.key)).toEqual(['g']);
    expect(s.again.map((x) => x.key)).toEqual(['g']);
    expect(s.lostSteam).toEqual({ unit: u[1], how: 'tired' });
    expect(s.ready).toEqual(['Eagles']);
  });

  it('knows when the ice time is over', () => {
    const now = new Date('2026-10-22T02:30:00Z'); // 7:30 pm in Vancouver on Oct 21
    expect(practiceOver({ date: '2026-10-21', startTime: '18:00', minutes: 60 }, now)).toBe(true);
    expect(practiceOver({ date: '2026-10-21', startTime: '19:00', minutes: 60 }, now)).toBe(false);
    expect(practiceOver({ date: '2026-10-20', startTime: '18:00', minutes: 60 }, now)).toBe(true);
  });

  describe('skipped drills (shared)', () => {
    const u = rateUnits(p, team, byId);
    const mk = (editor: string, savedAt: string, key: string, rating: 'hit' | 'flop' | 'skipped' | 'ran', drillId = 'airplanes'): Checkin => ({ ...base, userId: editor, editor, savedAt, marks: [{ key, drillId, rating, reasons: [] }] });

    it('keeps skipped and ran marks, with no reasons, and accepts a block id for a rotation', () => {
      const m = cleanMarks([{ key: 'a', drillId: 'x', rating: 'skipped', reasons: ['waiting'] }, { key: 'r', drillId: 'x', rating: 'skipped', reasons: [] }, { key: 'g', drillId: 'x', rating: 'ran', reasons: [] }, { key: 'r', drillId: 'x', rating: 'hit', reasons: [] }], u);
      expect(m.map((x) => [x.key, x.rating, x.reasons.length])).toEqual([['a', 'skipped', 0], ['r', 'skipped', 0], ['g', 'ran', 0]]);
    });

    it('an assistant marks skipped; the summary shows it by that coach, and the drill is not rated', () => {
      const s = summarize([mk('Kara', '2026-10-20T19:00Z', 'a', 'skipped')], u);
      expect(s.skipped.map((x) => [x.key, x.by])).toEqual([['a', 'Kara']]);
      expect(s.hits).toEqual([]);
      expect(s.flops).toEqual([]);
    });

    it('the latest saved mark wins: ran overrides skipped, a later skipped overrides ran', () => {
      expect(effectiveSkips([mk('Kara', '2026-10-20T19:00Z', 'a', 'skipped'), mk('Brett', '2026-10-20T19:05Z', 'a', 'ran')])).toEqual([]);
      expect(effectiveSkips([mk('Kara', '2026-10-20T19:00Z', 'a', 'ran'), mk('Brett', '2026-10-20T19:05Z', 'a', 'skipped')]).map((x) => x.by)).toEqual(['Brett']);
    });

    it('a later Big hit or Flopped means it ran', () => {
      expect(effectiveSkips([mk('Kara', '2026-10-20T19:00Z', 'a', 'skipped'), mk('Brett', '2026-10-20T19:05Z', 'a', 'hit')])).toEqual([]);
      const s = summarize([mk('Kara', '2026-10-20T19:00Z', 'a', 'skipped'), mk('Brett', '2026-10-20T19:05Z', 'a', 'flop')], u);
      expect(s.skipped).toEqual([]);
      expect(s.flops.map((x) => x.key)).toEqual(['a']);
    });

    it('two saves at the same moment: the later one in the list wins, same answer every time', () => {
      const x = [mk('Kara', '2026-10-20T19:00Z', 'a', 'skipped'), mk('Brett', '2026-10-20T19:00Z', 'a', 'ran')];
      expect(effectiveSkips(x)).toEqual([]);
      expect(effectiveSkips([...x].reverse()).map((y) => y.by)).toEqual(['Kara']);
    });

    it('a rotation is skipped as a whole block, listed once', () => {
      const s = summarize([mk('Kara', '2026-10-20T19:00Z', 'r', 'skipped', 'rotation-backwards-day')], u);
      expect(s.skipped.map((x) => x.key)).toEqual(['r:A']);
    });

    it('old check-ins without skipped marks summarize as before', () => {
      const s = summarize([mk('Brett', '', 'g', 'hit', 'game-garbage-trucks')], u);
      expect(s.skipped).toEqual([]);
      expect(s.hits.map((x) => x.key)).toEqual(['g']);
    });
  });

  describe('ice time as run', () => {
    it('drops skipped blocks from the plan, and leaves practices nobody checked in on as planned', () => {
      const plans = [{ id: 'p', blocks }, { id: 'other', blocks }];
      const skip: Checkin = { ...base, userId: 'k', editor: 'Kara', savedAt: '2026-10-20T19:00Z', marks: [{ key: 'a', drillId: 'airplanes', rating: 'skipped', reasons: [] }, { key: 'r', drillId: 'rotation-backwards-day', rating: 'skipped', reasons: [] }] };
      const out = asRun(plans, [skip]);
      expect(out[0].blocks.map((b) => b.id)).toEqual(['w', 'g']);
      expect(out[1].blocks.map((b) => b.id)).toEqual(['a', 'w', 'r', 'g']);
    });
  });
});

describe('scrimmage focus', () => {
  it('takes a skill group with or without a skill, and leaves it alone when absent', () => {
    expect(checkinInput.parse({}).focus).toBeUndefined();
    expect(checkinInput.parse({ focus: null }).focus).toBeNull();
    expect(checkinInput.parse({ focus: { topic: 'tp_abc123' } }).focus).toEqual({ topic: 'tp_abc123', skill: null });
    expect(checkinInput.parse({ focus: { topic: 'tp_abc123', skill: 'sk_abc123' } }).focus?.skill).toBe('sk_abc123');
  });
  it('rejects anything that is not a library id', () => {
    expect(checkinInput.safeParse({ focus: { topic: 'Stopping' } }).success).toBe(false);
    expect(checkinInput.safeParse({ focus: { topic: 'tp_abc123', skill: 'Johnny' } }).success).toBe(false);
  });
});

describe('checkinStatus (Today stops asking once you have checked in)', () => {
  const rows = [
    { practiceId: 'p1', userId: 'u1', editor: 'Brett' },
    { practiceId: 'p1', userId: 'u2', editor: 'Kara' },
    { practiceId: 'p0', userId: 'u3', editor: 'Sam' },
  ];
  const first = (n: string) => n.charAt(0);
  it('is mine once I saved, and lists every coach who has, for all coaches to see', () => {
    const s = checkinStatus(rows, 'p1', 'u1', 3, 'p2', first);
    expect(s.mine).toBe(true);
    expect(s.who).toEqual([{ initial: 'B', name: 'Brett', me: true }, { initial: 'K', name: 'Kara', me: false }]);
    expect(s.coaches).toBe(3);
    expect(s.nextPlanId).toBe('p2');
  });
  it('is not mine when only a co-coach saved, or another practice was checked in', () => {
    expect(checkinStatus(rows, 'p1', 'u3', 3, null, first).mine).toBe(false);
    expect(checkinStatus(rows, 'p9', 'u1', 3, null, first)).toMatchObject({ mine: false, who: [] });
  });
});
