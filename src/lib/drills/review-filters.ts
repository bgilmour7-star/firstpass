import type { DrillFacets } from './facets';
import { AGE_GROUPS, EFFORT_LABEL, FORMAT_LABEL, GROUP_MODEL_LABEL, PART_LABEL } from './schema';
import { library } from '@/lib/skills/library';

/**
 * The filters on the drill review list (one row of selects). A filter holds one value; the
 * three skill filters can be narrowed to Main with `main`. Counts per option say how many drills
 * the option would leave, so an option that leaves none can be greyed out.
 */
export const FILTER_KEYS = ['area', 'group', 'skill', 'age', 'part', 'setup', 'effort', 'format', 'needs', 'source'] as const;
export type FilterKey = (typeof FILTER_KEYS)[number];
export type Filters = Partial<Record<FilterKey, string>> & { main?: boolean };

export const NEEDS_LABEL: Record<string, string> = {
  untagged: 'No skill group tags',
  'no-skills': 'Skill groups, no skills picked',
  warnings: 'Tag warnings',
  'no-effort-format': 'Effort or format not set',
  diagram: 'Waiting on a diagram change',
};

export const FILTER_NAME: Record<FilterKey, string> = {
  area: 'Skill area',
  group: 'Skill group',
  skill: 'Skill',
  age: 'Age',
  part: 'Part of practice',
  setup: 'Set-up',
  effort: 'Effort',
  format: 'Group format',
  needs: 'Needs work',
  source: 'Source',
};

/** Read the filters from a query string's values. Anything that isn't a real option is dropped. */
export function parseFilters(get: (k: string) => string | null | undefined): Filters {
  const out: Filters = {};
  const ok: Record<FilterKey, (v: string) => boolean> = {
    area: (v) => library.topics.some((t) => t.area === v),
    group: (v) => library.topics.some((t) => t.id === v),
    skill: (v) => library.skills.some((k) => k.id === v),
    age: (v) => (AGE_GROUPS as readonly string[]).includes(v),
    part: (v) => v in PART_LABEL,
    setup: (v) => v in GROUP_MODEL_LABEL,
    effort: (v) => v in EFFORT_LABEL,
    format: (v) => v in FORMAT_LABEL,
    needs: (v) => v in NEEDS_LABEL,
    source: (v) => v.length > 0 && v.length < 80,
  };
  for (const k of FILTER_KEYS) {
    const v = get(k);
    if (v && ok[k](v)) out[k] = v;
  }
  if (get('main') === '1' && (out.area || out.group || out.skill)) out.main = true;
  return out;
}

export function filtersToQuery(f: Filters): URLSearchParams {
  const p = new URLSearchParams();
  for (const k of FILTER_KEYS) if (f[k]) p.set(k, f[k]!);
  if (f.main) p.set('main', '1');
  return p;
}

export const activeKeys = (f: Filters): FilterKey[] => FILTER_KEYS.filter((k) => f[k]);

/** Does the drill pass every filter, leaving out `skip` (used to count what an option would leave). */
export function matchesFilters(d: DrillFacets, f: Filters, skip?: FilterKey): boolean {
  const need = f.main ? 2 : 1;
  const on = (k: FilterKey) => k !== skip && f[k];
  if (on('area') && (d.area[f.area!] ?? 0) < need) return false;
  if (on('group') && (d.topic[f.group!] ?? 0) < need) return false;
  if (on('skill') && (d.skill[f.skill!] ?? 0) < need) return false;
  if (on('age') && !d.ages.includes(f.age!)) return false;
  if (on('part') && d.part !== f.part) return false;
  if (on('setup') && d.groupModel !== f.setup) return false;
  if (on('effort') && d.effort !== f.effort) return false;
  if (on('format') && d.format !== f.format) return false;
  if (on('needs') && !d.needs.includes(f.needs!)) return false;
  if (on('source') && d.source !== f.source) return false;
  return true;
}

/** How many drills the filters leave if `key` were set to `value` (or cleared, when value is ''), as withFilter would apply it. */
export function countWith(items: DrillFacets[], f: Filters, key: FilterKey, value: string): number {
  const next = withFilter(f, key, value);
  return items.filter((d) => matchesFilters(d, next)).length;
}

/** Set or clear one filter. Picking an area or group drops a group or skill that no longer sits under it; "Main only" goes when no skill filter is left. */
export function withFilter(f: Filters, key: FilterKey, value: string): Filters {
  const next: Filters = { ...f };
  if (value) next[key] = value;
  else delete next[key];
  const topicOf = (g: string) => library.topics.find((t) => t.id === g);
  const skillTopic = (s: string) => library.skills.find((k) => k.id === s)?.topic;
  if (next.group && next.area && topicOf(next.group)?.area !== next.area) delete next.group;
  if (next.skill && next.group && skillTopic(next.skill) !== next.group) delete next.skill;
  if (next.skill && next.area && !next.group && topicOf(skillTopic(next.skill) ?? "")?.area !== next.area) delete next.skill;
  if (!next.area && !next.group && !next.skill) delete next.main;
  return next;
}

/** When few drills match: the one active filter that would give the most drills back if it were off. */
export function mostHidden(items: DrillFacets[], f: Filters): { key: FilterKey; count: number } | null {
  const keys = activeKeys(f);
  if (!keys.length) return null;
  const best = keys.map((key) => ({ key, count: countWith(items, f, key, "") })).sort((a, b) => b.count - a.count)[0];
  return best;
}
