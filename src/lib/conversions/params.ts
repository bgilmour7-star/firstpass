import { vanDay } from '@/lib/site/summary';

// The address of a Conversions view (decision 0066): period, channel, step, internal, search. Shared by the pages and the CSV.

/** Open sign-up day (decision 0033): nothing before it is a conversion. */
export const OPEN = '2026-11-16';
export const PRESETS = [['7', 'Last 7 days'], ['30', 'Last 30 days'], ['90', 'Last 90 days'], ['all', 'Since open sign-up']] as const;

export type Params = { range?: string; channel?: string; stuck?: string; internal?: string; q?: string; age?: string; view?: string };
export type Raw = { [K in keyof Params]?: string | string[] };
const one = (v?: string | string[]) => (Array.isArray(v) ? v[0] : v);

export function cleanParams(raw: Raw): Params {
  return { range: one(raw.range), channel: one(raw.channel)?.slice(0, 40), stuck: one(raw.stuck), internal: one(raw.internal), q: one(raw.q)?.slice(0, 20), age: one(raw.age)?.slice(0, 8), view: one(raw.view)?.slice(0, 8) };
}

/** The period: from and to (Vancouver days, never before open sign-up), and the preset key. */
export function periodOf(p: Params, now = new Date()) {
  const range = PRESETS.some(([k]) => k === p.range) ? (p.range as string) : '30';
  const to = vanDay(now);
  const span = range === 'all' ? 0 : Number(range);
  const rawFrom = span ? vanDay(new Date(now.getTime() - (span - 1) * 86_400_000)) : OPEN;
  return { range, from: rawFrom < OPEN ? OPEN : rawFrom, to };
}

/** The step filter: a step index below `steps`, or undefined. */
export const stuckOf = (p: Params, steps: number) => (p.stuck !== undefined && /^\d$/.test(p.stuck) && Number(p.stuck) < steps - 1 ? Number(p.stuck) : undefined);

export function hrefFor(base: string, p: Params, patch: Partial<Params>) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...p, ...patch })) if (v) qs.set(k, v);
  const s = qs.toString();
  return `${base}${s ? `?${s}` : ''}`;
}
