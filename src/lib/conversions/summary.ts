import { channelOf, type Channel } from '@/lib/site/summary';

// Admin → Conversions maths (decision 0066). Pure functions over the rows the two SQL functions return,
// so the numbers can be tested without a database. Days are Vancouver days as YYYY-MM-DD.

export type AccountRow = {
  /** Research code (c-0104). Never an email or user id. */
  code: string | null;
  createdOn: string;
  internal: boolean;
  invited: boolean;
  traced: boolean;
  source: string | null;
  landing: string | null;
  teamsMade: number;
  teamsJoined: number;
  firstTeamOn: string | null;
  planned: boolean;
  ranPractice: boolean;
  firstPracticeOn: string | null;
};

export type TeamRow = {
  createdOn: string;
  ageGroup: string;
  ice: string;
  headCode: string | null;
  internal: boolean;
  coaches: number;
  planned: boolean;
  ranPractice: boolean;
  firstPracticeOn: string | null;
  practicesRun: number;
};

export const ACCOUNT_STEPS = ['Made an account', 'Made or joined a team', 'Planned a practice', 'Ran a practice'] as const;
export const TEAM_STEPS = ['Made a team', 'Planned a practice', 'Ran a practice'] as const;

/** Whole percent of n in d, rounded half up; 0 when d is 0. */
export const percent = (n: number, d: number) => (d > 0 ? Math.floor((n / d) * 100 + 0.5) : 0);

export type FunnelStep = { label: string; count: number; lost: number | null; lostPct: number | null; ofFirst: number };
export type Funnel = { steps: FunnelStep[]; overall: number; totalFallOff: number; first: number; last: number };

/** Each step's count, what was lost from the step before (a count and a percent of that step), and the overall rate. */
export function funnelOf(labels: readonly string[], counts: number[]): Funnel {
  const steps = labels.map((label, i) => {
    const count = counts[i] ?? 0;
    const prev = i === 0 ? null : counts[i - 1] ?? 0;
    return { label, count, lost: prev === null ? null : prev - count, lostPct: prev === null ? null : percent(prev - count, prev), ofFirst: percent(count, counts[0] ?? 0) };
  });
  const first = counts[0] ?? 0;
  const last = counts[labels.length - 1] ?? 0;
  const overall = percent(last, first);
  return { steps, overall, totalFallOff: first > 0 ? 100 - overall : 0, first, last };
}

const reached = (r: AccountRow): boolean[] => [true, r.teamsMade + r.teamsJoined > 0, r.planned, r.ranPractice];
const reachedTeam = (r: TeamRow): boolean[] => [true, r.planned, r.ranPractice];

export const accountFunnel = (rows: AccountRow[]) => funnelOf(ACCOUNT_STEPS, ACCOUNT_STEPS.map((_, i) => rows.filter((r) => reached(r)[i]).length));
export const teamFunnel = (rows: TeamRow[]) => funnelOf(TEAM_STEPS, TEAM_STEPS.map((_, i) => rows.filter((r) => reachedTeam(r)[i]).length));

/** The furthest step an account reached (0-based). Someone who "is stuck at step n" has stepReached === n. */
export const stepReached = (r: AccountRow) => reached(r).filter(Boolean).length - 1;
export const teamStepReached = (r: TeamRow) => reachedTeam(r).filter(Boolean).length - 1;

export type AccountChannel = Channel | 'Invited to a team' | 'Not traced';
/** Invited coaches have their own value, and accounts with no same-day visit are Not traced (decision 0052). */
export const channelOfAccount = (r: AccountRow): AccountChannel => (r.invited ? 'Invited to a team' : r.traced ? channelOf(r.source) : 'Not traced');

export type AccountFilter = {
  from?: string;
  to?: string;
  /** Include accounts marked internal. Default false. */
  internal?: boolean;
  channel?: string;
  /** Only accounts stuck at this step (0-based): reached it, went no further. */
  stuck?: number;
  /** Matches a research code. */
  q?: string;
};

export function filterAccounts(rows: AccountRow[], f: AccountFilter): AccountRow[] {
  const q = f.q?.trim().toLowerCase();
  return rows.filter(
    (r) =>
      (f.internal || !r.internal) &&
      (!f.from || r.createdOn >= f.from) &&
      (!f.to || r.createdOn <= f.to) &&
      (!f.channel || channelOfAccount(r) === f.channel) &&
      (f.stuck === undefined || stepReached(r) === f.stuck) &&
      (!q || (r.code ?? '').toLowerCase().includes(q)),
  );
}

export function filterTeams(rows: TeamRow[], f: { from?: string; to?: string; internal?: boolean; ageGroup?: string; stuck?: number }): TeamRow[] {
  return rows.filter(
    (r) => (f.internal || !r.internal) && (!f.from || r.createdOn >= f.from) && (!f.to || r.createdOn <= f.to) && (!f.ageGroup || r.ageGroup === f.ageGroup) && (f.stuck === undefined || teamStepReached(r) === f.stuck),
  );
}

/** The days from..to inclusive. */
export function daysBetween(from: string, to: string): string[] {
  const out: string[] = [];
  for (let t = Date.parse(`${from}T12:00:00Z`); t <= Date.parse(`${to}T12:00:00Z`); t += 86_400_000) out.push(new Date(t).toISOString().slice(0, 10));
  return out;
}

/** One count per day from..to for the given days (for the trend line). */
export function dailyCounts(days: (string | null)[], from: string, to: string): { day: string; count: number }[] {
  const by = new Map<string, number>();
  for (const d of days) if (d) by.set(d, (by.get(d) ?? 0) + 1);
  return daysBetween(from, to).map((day) => ({ day, count: by.get(day) ?? 0 }));
}

/** Compare a period with the one just before it, as "↑ 12%", "↓ 8%", "No change", or null with nothing before. */
export function change(now: number, before: number): string | null {
  if (before === 0) return null;
  const pct = Math.round(((now - before) / before) * 100);
  return pct === 0 ? 'No change' : `${pct > 0 ? '↑' : '↓'} ${Math.abs(pct)}%`;
}
