import { AGE_GROUPS, type Drill } from './schema';
import { tagProblems } from '@/lib/skills/tags';
import { areaOf, library, skillById, topicById } from '@/lib/skills/library';

/**
 * What drill review can filter a drill by, worked out once per drill so the list can filter
 * in the browser. `area`, `topic` and `skill` map an id to 1 (Some) or 2 (Main). An area counts
 * through the drill's focus and through its skill group tags, whichever is higher.
 */
export type DrillFacets = {
  area: Record<string, 1 | 2>;
  topic: Record<string, 1 | 2>;
  skill: Record<string, 1 | 2>;
  ages: string[];
  part: string;
  groupModel: string;
  effort: string | null;
  format: string | null;
  source: string;
  /** Ways the drill still needs work: see NEEDS_LABEL in review-filters.ts. */
  needs: string[];
};

const up = (m: Record<string, 1 | 2>, k: string, v: 1 | 2) => {
  if ((m[k] ?? 0) < v) m[k] = v;
};

/** Sources are free text ("Hockey Canada U9 Plan 15 · skill 2.4.13"); filters group them by where they came from. */
export function sourceGroup(label: string): string {
  if (/^Coach request/i.test(label)) return 'Coach request';
  if (/^Hockey Canada U7/i.test(label)) return 'Hockey Canada U7';
  if (/^Hockey Canada U9/i.test(label)) return 'Hockey Canada U9';
  if (/^(Hockey Canada|OMHA)/i.test(label)) return 'Hockey Canada, older ages';
  return 'Ours and others';
}

export function facetsOf(d: Drill): DrillFacets {
  const area: Record<string, 1 | 2> = {};
  const topic: Record<string, 1 | 2> = {};
  const skill: Record<string, 1 | 2> = {};
  for (const f of d.focus) up(area, f.attribute, f.level);
  for (const t of d.topics) {
    up(topic, t.topic, t.level);
    const a = topicById.get(t.topic)?.area;
    if (a) up(area, a, t.level);
  }
  for (const k of d.skills) {
    if (skillById.has(k.skill)) up(skill, k.skill, k.level);
    const a = areaOf(k.skill);
    if (a) up(area, a, k.level);
  }
  const needs: string[] = [];
  if (d.topics.length === 0) needs.push('untagged');
  else if (d.skills.length === 0) needs.push('no-skills');
  if (tagProblems(d).warnings.length > 0) needs.push('warnings');
  if (!d.effort || !d.format) needs.push('no-effort-format');
  return { area, topic, skill, ages: d.ageGroups, part: d.part, groupModel: d.groupModel, effort: d.effort ?? null, format: d.format ?? null, source: sourceGroup(d.source.label), needs };
}

/** A drill with open diagram change requests also needs work. */
export function withOpenRequests(f: DrillFacets, open: number): DrillFacets {
  return open > 0 && !f.needs.includes("diagram") ? { ...f, needs: [...f.needs, "diagram"] } : f;
}

/** What a review card shows: the ages, then the skill groups and picked skills, Main first and otherwise in library order. */
export function cardTags(f: DrillFacets): { ages: string[]; groups: { name: string; level: 1 | 2 }[]; skills: { name: string; level: 1 | 2 }[] } {
  const pick = <T extends { id: string; name: string }>(all: T[], have: Record<string, 1 | 2>) =>
    all
      .filter((x) => have[x.id])
      .map((x) => ({ name: x.name, level: have[x.id] }))
      .sort((a, b) => b.level - a.level);
  return { ages: AGE_GROUPS.filter((a) => f.ages.includes(a)), groups: pick(library.topics, f.topic), skills: pick(library.skills, f.skill) };
}
