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
  /** First name (never an email), else null. */
  firstName: string | null;
  method: 'google' | 'email';
  practicesRun: number;
  lastActiveOn: string | null;
  surveyAnswered: boolean;
  notes: number;
  unsubscribed: boolean;
  teamName: string | null;
  teamRole: string | null;
  teamJoinedOn: string | null;
  teamAge: string | null;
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
  name: string;
  skaters: number;
  creatorName: string | null;
  lastPracticeOn: string | null;
  /** The creator's channel fields. */
  source: string | null;
  traced: boolean;
  invited: boolean;
};

export const ACCOUNT_STEPS = ['Created an account', 'Made or joined a team', 'Ran a practice', 'Ran again'] as const;
export const TEAM_STEPS = ['Created a team', 'Planned a practice', 'Ran a practice', 'Ran again'] as const;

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

const reached = (r: AccountRow): boolean[] => [true, r.teamsMade + r.teamsJoined > 0, r.ranPractice, r.practicesRun >= 2];
const reachedTeam = (r: TeamRow): boolean[] => [true, r.planned, r.ranPractice, r.practicesRun >= 2];

export const accountFunnel = (rows: AccountRow[]) => funnelOf(ACCOUNT_STEPS, ACCOUNT_STEPS.map((_, i) => rows.filter((r) => reached(r)[i]).length));
export const teamFunnel = (rows: TeamRow[]) => funnelOf(TEAM_STEPS, TEAM_STEPS.map((_, i) => rows.filter((r) => reachedTeam(r)[i]).length));

/** The furthest step an account reached (0-based). Someone who "is stuck at step n" has stepReached === n. */
export const stepReached = (r: AccountRow) => reached(r).filter(Boolean).length - 1;
export const teamStepReached = (r: TeamRow) => reachedTeam(r).filter(Boolean).length - 1;

export type AccountChannel = Channel | 'Invited to a team' | 'Not traced';
/** A team's channel is its creator's. */
export const channelOfTeam = (r: TeamRow): AccountChannel => (r.invited ? 'Invited to a team' : r.traced ? channelOf(r.source) : 'Not traced');
/** Invited coaches have their own value, and accounts with no same-day visit are Not traced (decision 0052). */
export const channelOfAccount = (r: AccountRow): AccountChannel => (r.invited ? 'Invited to a team' : r.traced ? channelOf(r.source) : 'Not traced');

export type AccountFilter = {
  from?: string;
  to?: string;
  /** Include accounts marked internal. Default false. */
  internal?: boolean;
  /** Any of these channels. */
  channels?: string[];
  team?: 'has' | 'none';
  /** Any of these age groups (the account's first team). */
  ages?: string[];
  /** Only accounts stuck at this step (0-based): reached it, went no further. */
  stuck?: number;
  /** Matches a research code, first name or team name. */
  q?: string;
};

export function filterAccounts(rows: AccountRow[], f: AccountFilter): AccountRow[] {
  const q = f.q?.trim().toLowerCase();
  return rows.filter(
    (r) =>
      (f.internal || !r.internal) &&
      (!f.from || r.createdOn >= f.from) &&
      (!f.to || r.createdOn <= f.to) &&
      (!f.channels?.length || f.channels.includes(channelOfAccount(r))) &&
      (!f.team || (f.team === 'has') === (r.teamsMade + r.teamsJoined > 0)) &&
      (!f.ages?.length || (r.teamAge !== null && f.ages.includes(r.teamAge))) &&
      (f.stuck === undefined || stepReached(r) === f.stuck) &&
      (!q || [r.code, r.firstName, r.teamName].some((v) => (v ?? '').toLowerCase().includes(q))),
  );
}

export type TeamFilter = { from?: string; to?: string; internal?: boolean; channels?: string[]; ages?: string[]; coaches?: '1' | '2'; stuck?: number; q?: string };

export function filterTeams(rows: TeamRow[], f: TeamFilter): TeamRow[] {
  const q = f.q?.trim().toLowerCase();
  return rows.filter(
    (r) =>
      (f.internal || !r.internal) &&
      (!f.from || r.createdOn >= f.from) &&
      (!f.to || r.createdOn <= f.to) &&
      (!f.ages?.length || f.ages.includes(r.ageGroup)) &&
      (!f.coaches || (f.coaches === '2' ? r.coaches >= 2 : r.coaches < 2)) &&
      (!f.channels?.length || f.channels.includes(channelOfTeam(r))) &&
      (f.stuck === undefined || teamStepReached(r) === f.stuck) &&
      (!q || [r.headCode, r.creatorName, r.name].some((v) => (v ?? '').toLowerCase().includes(q))),
  );
}

export type SortKey = 'created' | 'practices' | 'last';
/** Newest created first by default; practices and last active put the most first. Ties keep the incoming order. */
export function sortAccounts(rows: AccountRow[], by: SortKey): AccountRow[] {
  const key = (r: AccountRow) => (by === 'practices' ? String(r.practicesRun).padStart(6, '0') : by === 'last' ? r.lastActiveOn ?? '' : r.createdOn);
  return [...rows].sort((a, b) => key(b).localeCompare(key(a)));
}
export function sortTeams(rows: TeamRow[], by: SortKey): TeamRow[] {
  const key = (r: TeamRow) => (by === 'practices' ? String(r.practicesRun).padStart(6, '0') : by === 'last' ? r.lastPracticeOn ?? '' : r.createdOn);
  return [...rows].sort((a, b) => key(b).localeCompare(key(a)));
}

const AGES = new Set(['U5', 'U6', 'U7', 'U8', 'U9']);

/** Short notes to put on a row: possible duplicates and teams outside the app's U5 to U9 range. */
export function accountFlags(r: AccountRow, all: AccountRow[]): string[] {
  const out: string[] = [];
  const name = r.firstName?.trim().toLowerCase();
  if (name) {
    const t = Date.parse(`${r.createdOn}T12:00:00Z`);
    const twin = all.find((o) => o !== r && o.firstName?.trim().toLowerCase() === name && o.code && Math.abs(Date.parse(`${o.createdOn}T12:00:00Z`) - t) <= 86_400_000 && o.createdOn <= r.createdOn);
    if (twin) out.push(`Maybe the same person as ${twin.code}`);
  }
  return out;
}
export function teamFlags(r: TeamRow, all: TeamRow[]): string[] {
  const out: string[] = [];
  if (r.headCode && all.some((o) => o !== r && o.headCode === r.headCode && o.name.trim().toLowerCase() === r.name.trim().toLowerCase())) out.push('Same name as another team');
  if (!AGES.has(r.ageGroup)) out.push('Outside U5 to U9');
  return out;
}

/** Whole days from a Vancouver day to another (today). */
export const daysAgo = (day: string, today: string) => Math.max(0, Math.round((Date.parse(`${today}T12:00:00Z`) - Date.parse(`${day}T12:00:00Z`)) / 86_400_000));
export const ago = (n: number) => (n === 0 ? 'Today' : n === 1 ? 'Yesterday' : `${n} days ago`);

/** The pips and label an account shows (0-based furthest step). */
export const ACCOUNT_STAGE = ['No team', 'Team set up', 'Ran 1 practice', 'Ran again'] as const;
export const TEAM_STAGE = ['Created', 'Planned', 'Ran 1 practice', 'Ran again'] as const;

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

/** New per week (weeks start Monday, Vancouver days) for the “New each week” chart. */
export function weeklyCounts(days: { day: string; count: number }[]): { week: string; count: number }[] {
  const out: { week: string; count: number }[] = [];
  for (const d of days) {
    const t = new Date(`${d.day}T12:00:00Z`);
    const back = (t.getUTCDay() + 6) % 7;
    const week = new Date(t.getTime() - back * 86_400_000).toISOString().slice(0, 10);
    const last = out[out.length - 1];
    if (last && last.week === week) last.count += d.count;
    else out.push({ week, count: d.count });
  }
  return out;
}

/** The last 30 days against the 30 before, for “7 in the last 30 days, up from 4”. */
export function recentVsBefore(days: (string | null)[], today: string): { now: number; before: number } {
  const t = Date.parse(`${today}T12:00:00Z`);
  let now = 0, before = 0;
  for (const d of days) {
    if (!d) continue;
    const age = Math.round((t - Date.parse(`${d}T12:00:00Z`)) / 86_400_000);
    if (age >= 0 && age < 30) now++;
    else if (age >= 30 && age < 60) before++;
  }
  return { now, before };
}
