// Drill minutes by skill and skill group (decision 0076). Rules, no AI, no database: everything is worked out
// from the plans, the check-ins and the drills' skill-group tags.
//
// A drill's minutes count in full toward every skill group it lists (Main and Some both) and once toward each skill
// those groups roll up to. So skill minutes can add up to more than the time on the ice: these are drill minutes,
// not practice time. This is deliberately not `ice-time.ts` (Some counts half there, and goal targets depend on it).
//
// A block the coaches marked skipped at check-in counts for nothing and is listed on the practice instead. A
// practice counts in a month once its ice time is over (America/Vancouver) and it has a block that was not skipped.
// The month is the practice date's YYYY-MM.

import type { Drill } from '../drills/schema';
import { FOCUS_ATTRIBUTES } from '../drills/schema';
import { effectiveSkips, practiceOver, type Checkin } from '../plans/checkin';
import { rotationToday, type Block, type Practice } from '../plans/schema';
import { areaOf } from '../skills/library';
import type { Attribute } from './levels';

export type DrillTags = Pick<Drill, 'topics'>;
export type PlanForMinutes = Pick<Practice, 'id' | 'date' | 'startTime' | 'minutes' | 'blocks'>;

/** One drill's time in a practice, and where it counts. */
export type DrillTime = {
  blockId: string;
  drillId: string;
  minutes: number;
  /** Skill groups (topic ids) this drill works on. Empty when the drill has no tags. */
  groups: string[];
  /** The skills those groups roll up to, in the fixed skill order. */
  skills: Attribute[];
};

export type SkippedDrill = { blockId: string; drillId: string; minutes: number };

export type PracticeMinutes = {
  practiceId: string;
  date: string;
  /** Drills that ran, in plan order. */
  drills: DrillTime[];
  /** Planned drills the coaches marked skipped: not counted. */
  skipped: SkippedDrill[];
  bySkill: Record<Attribute, number>;
  byGroup: Record<string, number>;
  /** Drill minutes with each drill counted once (what the practice's drill blocks add up to). */
  drillMinutes: number;
  /** Minutes of drills that have no skill-group tags: counted in drillMinutes, nowhere else. */
  untaggedMinutes: number;
};

export type MonthMinutes = {
  /** "2026-12" */
  month: string;
  practiceCount: number;
  practices: PracticeMinutes[];
  bySkill: Record<Attribute, number>;
  byGroup: Record<string, number>;
  drillMinutes: number;
  untaggedMinutes: number;
};

const emptySkills = (): Record<Attribute, number> => Object.fromEntries(FOCUS_ATTRIBUTES.map((a) => [a, 0])) as Record<Attribute, number>;

/** The drills in a block and the minutes each one gets. A rotation runs a station per group today. */
function blockDrills(b: Block, groupCount: number): { drillId: string; minutes: number }[] {
  if (b.kind === 'drill' || b.kind === 'stations') return b.drillId ? [{ drillId: b.drillId, minutes: b.minutes }] : [];
  if (b.kind === 'rotation') {
    const active = rotationToday(b, groupCount).active;
    if (b.drillId) return [{ drillId: b.drillId, minutes: b.minutes * Math.max(1, active.length) }];
    return active.flatMap((s) => (s.drillId ? [{ drillId: s.drillId, minutes: b.minutes }] : []));
  }
  return [];
}

function skillsOf(groups: string[]): Attribute[] {
  const have = new Set(groups.map((g) => areaOf(g)).filter((a): a is Attribute => !!a));
  return FOCUS_ATTRIBUTES.filter((a) => have.has(a));
}

/** Drill minutes for one practice. `skippedBlockIds` are blocks the coaches marked skipped. */
export function practiceMinutes(
  p: Pick<PlanForMinutes, 'id' | 'date' | 'blocks'>,
  drills: Map<string, DrillTags>,
  skippedBlockIds: Set<string> = new Set(),
  groupCount = 3,
): PracticeMinutes {
  const out: PracticeMinutes = { practiceId: p.id, date: p.date, drills: [], skipped: [], bySkill: emptySkills(), byGroup: {}, drillMinutes: 0, untaggedMinutes: 0 };
  for (const b of p.blocks) {
    for (const d of blockDrills(b, groupCount)) {
      if (skippedBlockIds.has(b.id)) {
        out.skipped.push({ blockId: b.id, drillId: d.drillId, minutes: d.minutes });
        continue;
      }
      const groups = [...new Set((drills.get(d.drillId)?.topics ?? []).map((t) => t.topic))];
      const skills = skillsOf(groups);
      out.drills.push({ blockId: b.id, drillId: d.drillId, minutes: d.minutes, groups, skills });
      out.drillMinutes += d.minutes;
      if (!groups.length) out.untaggedMinutes += d.minutes;
      for (const g of groups) out.byGroup[g] = (out.byGroup[g] ?? 0) + d.minutes;
      for (const s of skills) out.bySkill[s] += d.minutes;
    }
  }
  return out;
}

/**
 * Drill minutes by month for a team's practices, oldest month first. Pass the plans as planned and every check-in:
 * skipped blocks come from the check-ins (`effectiveSkips`). Months with no counted practice are left out, so a
 * missing month means "nothing to count", never zero minutes.
 */
export function monthlyMinutes(
  plans: PlanForMinutes[],
  checkins: Pick<Checkin, 'practiceId' | 'marks' | 'editor' | 'savedAt'>[],
  drills: Map<string, DrillTags>,
  opts: { now?: Date; groupCount?: number } = {},
): MonthMinutes[] {
  const now = opts.now ?? new Date();
  const byPractice = new Map<string, typeof checkins>();
  for (const c of checkins) byPractice.set(c.practiceId, [...(byPractice.get(c.practiceId) ?? []), c]);
  const months = new Map<string, MonthMinutes>();
  for (const p of [...plans].sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime))) {
    if (!practiceOver(p, now)) continue;
    const skipped = new Set(effectiveSkips(byPractice.get(p.id) ?? []).map((k) => k.blockId));
    if (!p.blocks.some((b) => !skipped.has(b.id))) continue;
    const pm = practiceMinutes(p, drills, skipped, opts.groupCount);
    const key = p.date.slice(0, 7);
    const m = months.get(key) ?? { month: key, practiceCount: 0, practices: [], bySkill: emptySkills(), byGroup: {}, drillMinutes: 0, untaggedMinutes: 0 };
    m.practiceCount += 1;
    m.practices.push(pm);
    for (const a of FOCUS_ATTRIBUTES) m.bySkill[a] += pm.bySkill[a];
    for (const [g, v] of Object.entries(pm.byGroup)) m.byGroup[g] = (m.byGroup[g] ?? 0) + v;
    m.drillMinutes += pm.drillMinutes;
    m.untaggedMinutes += pm.untaggedMinutes;
    months.set(key, m);
  }
  return [...months.values()].sort((a, b) => a.month.localeCompare(b.month));
}
