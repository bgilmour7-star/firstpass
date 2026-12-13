import { z } from 'zod';
import { GROUPS, type Drill } from '../drills/schema';
import { addMinutes, clock, rotationToday, startTimes, todayUnits, type Practice, type Team } from './schema';

// The after-practice check-in (decision 0007, "Strava style"): one overall answer, whether
// they lost steam and from when, and only the drills that stood out. Every drill not marked
// counts as OK. Each coach checks in on their own; answers are kept side by side.

export const OVERALL = ['rough', 'ok', 'great'] as const;
export const OVERALL_LABEL: Record<(typeof OVERALL)[number], [string, string]> = { rough: ['Rough', 'a grind'], ok: ['OK', 'did the job'], great: ['Great', 'they loved it'] };
export const STEAM = ['no', 'bored', 'tired'] as const;
export const STEAM_LABEL: Record<(typeof STEAM)[number], string> = { no: 'No', bored: 'Got bored', tired: 'Got tired' };
/** Reasons describe the drill. Boredom and tiredness are about the order of drills, so they are the "lost steam" question instead. */
export const REASONS = ['waiting', 'too_hard', 'too_easy', 'setup'] as const;
export const REASON_LABEL: Record<(typeof REASONS)[number], string> = { waiting: 'Too much waiting', too_hard: 'Too hard', too_easy: 'Too easy', setup: 'Confusing setup' };

export const markSchema = z.object({
  /** Which part of the practice: a block id, or "blockId:A" for one station or zone. */
  key: z.string().min(1).max(80),
  /** The drill, so its history follows it to future plans. */
  drillId: z.string().min(1),
  /** hit/flop rate the drill. skipped/ran say whether the block happened at all (shared, see effectiveSkips). */
  rating: z.enum(['hit', 'flop', 'skipped', 'ran']),
  reasons: z.array(z.enum(REASONS)).max(REASONS.length).default([]),
});

/** What the coaches want to work on next, from the skill library (ids only). Asked after a scrimmage. */
export const focusSchema = z.object({ topic: z.string().regex(/^tp_[a-z0-9]{6}$/), skill: z.string().regex(/^sk_[a-z0-9]{6}$/).nullable().default(null) });
export type CheckinFocus = z.infer<typeof focusSchema>;

export const checkinInput = z.object({
  overall: z.enum(OVERALL).nullable().default(null),
  steam: z.enum(STEAM).nullable().default(null),
  /** The unit key they lost steam from. */
  steamFrom: z.string().max(80).nullable().default(null),
  ready: z.array(z.enum(GROUPS)).max(3).default([]),
  note: z.string().max(500).default(''),
  marks: z.array(markSchema).max(40).default([]),
  /** Scrimmage check-ins only. Undefined leaves the saved value alone; null clears it. */
  focus: focusSchema.nullable().optional(),
});
export type CheckinInput = z.infer<typeof checkinInput>;
export type Mark = z.infer<typeof markSchema>;
export type Checkin = CheckinInput & { practiceId: string; teamId: string; userId: string; editor: string; savedAt: string };

/** One thing to rate: a drill, a station, or a rotation zone. */
export type RateUnit = { key: string; drillId: string; name: string; time: string; zone?: string; group?: string };

/** The practice as a list of things to rate, in order. Activities (water, huddle) and empty blocks are left out. */
export function rateUnits(p: Pick<Practice, 'blocks' | 'startTime' | 'attendance'>, team: Pick<Team, 'groups'>, byId: Map<string, Pick<Drill, 'funName' | 'zones'>>): RateUnit[] {
  const gc = todayUnits(team, p.attendance).length;
  const times = startTimes(p.startTime, p.blocks, gc);
  const out: RateUnit[] = [];
  p.blocks.forEach((b, i) => {
    const time = clock(times[i]);
    if (b.kind === 'activity') return;
    if (b.kind === 'drill' || b.kind === 'stations') {
      const d = b.drillId ? byId.get(b.drillId) : undefined;
      if (d) out.push({ key: b.id, drillId: b.drillId, name: d.funName, time });
      return;
    }
    // A rotation: each zone running today is rated on its own; they share the block's time.
    const { active } = rotationToday(b, gc);
    const rot = b.drillId ? byId.get(b.drillId) : undefined;
    active.forEach((s, j) => {
      const at = clock(addMinutes(times[i], b.minutes * j));
      if (rot) {
        const z = rot.zones?.find((x) => x.station === s.station);
        if (z) out.push({ key: `${b.id}:${s.station}`, drillId: b.drillId!, name: z.name, time: at, zone: s.station, group: rot.funName });
      } else if (s.drillId && byId.get(s.drillId)) {
        out.push({ key: `${b.id}:${s.station}`, drillId: s.drillId, name: byId.get(s.drillId)!.funName, time: at, zone: s.station, group: 'Rotation' });
      }
    });
  });
  return out;
}

/** The block a mark or unit belongs to: a rotation zone key is "blockId:station". */
export const blockOf = (key: string) => key.split(':')[0];
const isRating = (r: Mark['rating']) => r === 'hit' || r === 'flop';

/** Keep only marks that match the practice, with reasons only on Flopped. Skipped/ran may name a whole block. */
export function cleanMarks(marks: Mark[], units: RateUnit[]): Mark[] {
  const byKey = new Map(units.map((u) => [u.key, u]));
  for (const u of units) if (!byKey.has(blockOf(u.key))) byKey.set(blockOf(u.key), u);
  const seen = new Set<string>();
  return marks.flatMap((m) => {
    const u = isRating(m.rating) ? units.find((x) => x.key === m.key) : byKey.get(m.key);
    if (!u || seen.has(m.key)) return [];
    seen.add(m.key);
    return [{ key: m.key, drillId: u.drillId, rating: m.rating, reasons: m.rating === 'flop' ? [...new Set(m.reasons)] : [] }];
  });
}

/**
 * Whether a block was skipped is a fact about the practice, not an opinion, so any coach can
 * record it and it is shared. For each block the latest saved mark among skipped/ran/hit/flop
 * decides: the block counts as skipped only if that mark is "skipped" (a hit or flop means it ran).
 */
export function effectiveSkips(checkins: Pick<Checkin, 'marks' | 'editor' | 'savedAt'>[]): { blockId: string; by: string; savedAt: string }[] {
  const latest = new Map<string, { rating: Mark['rating']; by: string; savedAt: string }>();
  // Oldest first, so on equal times the later entry wins.
  const sorted = checkins.map((c, i) => ({ c, i })).sort((a, b) => a.c.savedAt.localeCompare(b.c.savedAt) || a.i - b.i);
  for (const { c } of sorted)
    for (const m of c.marks) latest.set(blockOf(m.key), { rating: m.rating, by: c.editor, savedAt: c.savedAt });
  return [...latest].filter(([, v]) => v.rating === 'skipped').map(([blockId, v]) => ({ blockId, by: v.by, savedAt: v.savedAt }));
}

/**
 * Plans as they were actually run: blocks the coaches marked skipped count as zero minutes in ice time
 * and season focus. A practice nobody checked in on counts as planned.
 */
export function asRun<P extends { id: string; blocks: Practice['blocks'] }>(practices: P[], checkins: Checkin[]): P[] {
  const by = new Map<string, Checkin[]>();
  for (const c of checkins) by.set(c.practiceId, [...(by.get(c.practiceId) ?? []), c]);
  return practices.map((p) => {
    const skipped = new Set(effectiveSkips(by.get(p.id) ?? []).map((k) => k.blockId));
    return skipped.size ? { ...p, blocks: p.blocks.filter((b) => !skipped.has(b.id)) } : p;
  });
}

export type CheckinSummary = {
  hits: RateUnit[];
  flops: (RateUnit & { reasons: string[]; by: string[] })[];
  split: RateUnit[];
  /** Planned drills that never ran, with the coach who marked them. */
  skipped: (RateUnit & { by: string })[];
  /** The earliest point any coach said they lost steam, and how. */
  lostSteam: { unit: RateUnit; how: 'bored' | 'tired' } | null;
  ready: string[];
  /** Big hits that were also Big hits at an earlier practice. */
  again: RateUnit[];
  coaches: { userId: string; editor: string }[];
};

/**
 * Everyone's answers merged, never averaged away: a unit counts as a Big hit or a Flop when
 * the coaches who marked it agree; when they disagree it is a split.
 */
export function summarize(checkins: Checkin[], units: RateUnit[], earlier: Checkin[] = []): CheckinSummary {
  const hits: RateUnit[] = [], flops: CheckinSummary['flops'] = [], split: RateUnit[] = [];
  const skips = new Map(effectiveSkips(checkins).map((s) => [s.blockId, s.by]));
  const skipped: CheckinSummary['skipped'] = [];
  const seenBlocks = new Set<string>();
  for (const u of units) {
    const sb = skips.get(blockOf(u.key));
    if (sb !== undefined) {
      if (!seenBlocks.has(blockOf(u.key))) skipped.push({ ...u, by: sb });
      seenBlocks.add(blockOf(u.key));
      continue;
    }
    const marks = checkins.flatMap((c) => c.marks.filter((m) => m.key === u.key && isRating(m.rating)).map((m) => ({ m, by: c.editor })));
    if (!marks.length) continue;
    const kinds = new Set(marks.map((x) => x.m.rating));
    if (kinds.size > 1) split.push(u);
    else if (kinds.has('hit')) hits.push(u);
    else flops.push({ ...u, reasons: [...new Set(marks.flatMap((x) => x.m.reasons))].map((r) => REASON_LABEL[r as keyof typeof REASON_LABEL]), by: marks.map((x) => x.by) });
  }
  const order = new Map(units.map((u, i) => [u.key, i]));
  const steam = checkins
    .filter((c) => (c.steam === 'bored' || c.steam === 'tired') && c.steamFrom && order.has(c.steamFrom))
    .sort((a, b) => order.get(a.steamFrom!)! - order.get(b.steamFrom!)!)[0];
  const earlierHits = new Set(earlier.flatMap((c) => c.marks.filter((m) => m.rating === 'hit').map((m) => m.drillId)));
  return {
    hits,
    flops,
    split,
    skipped,
    lostSteam: steam ? { unit: units[order.get(steam.steamFrom!)!], how: steam.steam as 'bored' | 'tired' } : null,
    ready: GROUPS.filter((g) => checkins.some((c) => c.ready.includes(g))),
    again: hits.filter((u) => earlierHits.has(u.drillId)),
    coaches: checkins.map((c) => ({ userId: c.userId, editor: c.editor })),
  };
}

/** When a practice's ice time is over, in the team's time zone. */
export function practiceOver(p: Pick<Practice, 'date' | 'startTime' | 'minutes'>, now = new Date()): boolean {
  const today = now.toLocaleDateString('en-CA', { timeZone: 'America/Vancouver' });
  if (p.date !== today) return p.date < today;
  const hhmm = now.toLocaleTimeString('en-GB', { timeZone: 'America/Vancouver', hour: '2-digit', minute: '2-digit', hour12: false });
  return hhmm >= addMinutes(p.startTime, p.minutes);
}

/** Who has checked in on a practice, and whether this coach has. Today stops asking once `mine` is true. */
export function checkinStatus(
  checkins: Pick<Checkin, 'practiceId' | 'userId' | 'editor'>[],
  practiceId: string,
  userId: string,
  coaches: number,
  nextPlanId: string | null,
  initialOf: (name: string) => string,
) {
  const here = checkins.filter((c) => c.practiceId === practiceId);
  return {
    mine: here.some((c) => c.userId === userId),
    who: here.map((c) => ({ initial: initialOf(c.editor), name: c.editor, me: c.userId === userId })),
    coaches,
    nextPlanId,
  };
}
