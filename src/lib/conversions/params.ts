import { vanDay } from '@/lib/site/summary';

// The address of a Conversions view (decision 0066): period, filters, step, sort, internal, search. Shared by the pages and the CSV.

export const PRESETS = [['7', 'Last 7 days'], ['30', 'Last 30 days'], ['60', 'Last 60 days'], ['90', 'Last 90 days'], ['all', 'All time']] as const;
export const DEFAULT_RANGE = '60';

export type Params = { range?: string; channel?: string; team?: string; age?: string; coaches?: string; stuck?: string; internal?: string; q?: string; sort?: string; chart?: string; view?: string };
export type Raw = { [K in keyof Params]?: string | string[] };
const one = (v?: string | string[]) => (Array.isArray(v) ? v[0] : v);

export function cleanParams(raw: Raw): Params {
  return {
    range: one(raw.range)?.slice(0, 4),
    channel: one(raw.channel)?.slice(0, 120),
    team: one(raw.team)?.slice(0, 4),
    age: one(raw.age)?.slice(0, 40),
    coaches: one(raw.coaches)?.slice(0, 1),
    stuck: one(raw.stuck)?.slice(0, 1),
    internal: one(raw.internal)?.slice(0, 1),
    q: one(raw.q)?.slice(0, 40),
    sort: one(raw.sort)?.slice(0, 10),
    chart: one(raw.chart)?.slice(0, 6),
    view: one(raw.view)?.slice(0, 8),
  };
}

/** A comma-separated parameter as a list. */
export const listOf = (v?: string) => (v ? v.split(',').map((x) => x.trim()).filter(Boolean).slice(0, 12) : []);

/** The period: from and to (Vancouver days) and the preset key. “All time” starts at the first row (`first`), else today. */
export function periodOf(p: Params, now = new Date(), first?: string) {
  const range = PRESETS.some(([k]) => k === p.range) ? (p.range as string) : DEFAULT_RANGE;
  const to = vanDay(now);
  const from = range === 'all' ? (first && first <= to ? first : to) : vanDay(new Date(now.getTime() - (Number(range) - 1) * 86_400_000));
  return { range, from, to };
}

/** The step filter: a step index below the last, or undefined. */
export const stuckOf = (p: Params, steps: number) => (p.stuck !== undefined && /^\d$/.test(p.stuck) && Number(p.stuck) < steps - 1 ? Number(p.stuck) : undefined);

export const sortOf = (p: Params): 'created' | 'practices' | 'last' => (p.sort === 'practices' || p.sort === 'last' ? p.sort : 'created');

export function hrefFor(base: string, p: Params, patch: Partial<Params>) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...p, ...patch })) if (v) qs.set(k, v);
  const s = qs.toString();
  return `${base}${s ? `?${s}` : ''}`;
}
