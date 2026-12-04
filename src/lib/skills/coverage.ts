import type { Drill } from '../drills/schema';
import { library } from './library';

// Milestone 15.1: which topics can a U7 team serve today? Read-only. A proposal, not a tag:
// the real tags come from admin review (15.3).

/**
 * Hockey Canada skill-code prefixes whose topic is known from the skill library sheet
 * ("Starting point" column). Provisional: only codes that appear there are mapped, others fall
 * back to the drill's area. Hockey Canada's wording and numbering are not shown to coaches.
 */
export const CODE_TOPIC: Record<string, string> = {
  '1.1': 'tp_smb857', // Balance and stance
  '1.2': 'tp_zt8yhy', // Edge control
  '1.3': 'tp_3nz9kv', // Striding
  '2.2': 'tp_h479ec', // Moving puck control
  '2.4': 'tp_d3tzfp', // Passing and receiving
  '3.1': 'tp_emyp3p', // Shots
};

export type Proposal = { basis: 'tagged' | 'code' | 'area' | 'none'; topics: string[]; areas: string[] };

export function proposeTopics(d: Pick<Drill, 'source' | 'focus'> & { topics?: Drill['topics'] }): Proposal {
  // A drill an admin has tagged is counted by its tags, Main or Some.
  if (d.topics?.length) return { basis: 'tagged', topics: d.topics.map((t) => t.topic), areas: d.focus.filter((f) => f.level === 2).map((f) => f.attribute) };
  const areas = d.focus.filter((f) => f.level === 2).map((f) => f.attribute);
  const codes = [...d.source.label.matchAll(/\b(\d)\.(\d)\.\d{2}\b/g)].map((m) => `${m[1]}.${m[2]}`);
  const topics = [...new Set(codes.map((c) => CODE_TOPIC[c]).filter((t): t is string => !!t))];
  if (topics.length) return { basis: 'code', topics, areas };
  return { basis: areas.length ? 'area' : 'none', topics: [], areas };
}

export type CoverageRow = { topic: string; name: string; area: string; live: number; review: number; areaOnly: number };

/** Drills per topic for one age. `code` counts need a mapped code; `areaOnly` counts Main-area drills with no mapped code. */
export function coverage(drills: (Pick<Drill, 'id' | 'source' | 'focus' | 'status' | 'ageGroups'> & { topics?: Drill['topics'] })[], age = 'U7'): CoverageRow[] {
  const mine = drills.filter((d) => d.ageGroups.includes(age as never));
  const rows = library.topics.map((t) => ({ topic: t.id, name: t.name, area: t.area, live: 0, review: 0, areaOnly: 0 }));
  const by = new Map(rows.map((r) => [r.topic, r]));
  for (const d of mine) {
    const p = proposeTopics(d);
    for (const t of p.topics) {
      const r = by.get(t);
      if (r) r[d.status === 'live' ? 'live' : 'review'] += 1;
    }
    if (p.basis !== 'code') for (const r of rows) if (p.areas.includes(r.area as never)) r.areaOnly += 1;
  }
  return rows;
}

export function coverageMarkdown(drills: Parameters<typeof coverage>[0], age = 'U7'): string {
  const rows = coverage(drills, age);
  const total = drills.filter((d) => d.ageGroups.includes(age as never));
  const withCode = total.filter((d) => ['tagged', 'code'].includes(proposeTopics(d).basis)).length;
  const lines = [
    `# ${age} drills by topic`,
    '',
    `${total.length} ${age} drills (${total.filter((d) => d.status === 'live').length} live). ${withCode} are tagged or have a Hockey Canada code that maps to a topic; the rest are counted by area only (a drill is listed under every topic of its Main areas).`,
    '',
    '| Area | Topic | Live | In review | Main-area drills, topic unknown |',
    '|---|---|---:|---:|---:|',
    ...rows.map((r) => `| ${r.area} | ${r.name} | ${r.live} | ${r.review} | ${r.areaOnly} |`),
    '',
    `Topics with fewer than 2 live drills: ${rows.filter((r) => r.live < 2).map((r) => r.name).join(', ') || 'none'}.`,
  ];
  return lines.join('\n');
}
