import type { AccountRow, TeamRow } from './summary';

// CSV for Admin → Conversions. Research codes and days only. A cell that starts with = + - @ or a tab/return is
// prefixed with a quote so a spreadsheet can't run it as a formula.
const cell = (v: unknown) => {
  let s = v === null || v === undefined ? '' : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const toCsv = (rows: unknown[][]) => rows.map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n';
const yn = (b: boolean) => (b ? 'yes' : 'no');

export function accountsCsv(rows: AccountRow[], channelOf: (r: AccountRow) => string): string {
  return toCsv([['code', 'made', 'internal', 'came_from', 'landing', 'first_team', 'planned', 'first_practice_run', 'practices_run', 'last_active'], ...rows.map((r) => [r.code, r.createdOn, yn(r.internal), channelOf(r), r.landing, r.firstTeamOn, yn(r.planned), r.firstPracticeOn, r.practicesRun, r.lastActiveOn])]);
}

export function teamsCsv(rows: TeamRow[]): string {
  return toCsv([['made', 'age_group', 'ice', 'head_coach', 'internal', 'coaches', 'planned', 'ran_practice', 'first_practice_run', 'practices_run', 'last_practice'], ...rows.map((r) => [r.createdOn, r.ageGroup, r.ice, r.headCode, yn(r.internal), r.coaches, yn(r.planned), yn(r.ranPractice), r.firstPracticeOn, r.practicesRun, r.lastPracticeOn])]);
}
