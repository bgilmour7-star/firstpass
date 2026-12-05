import 'server-only';
import { promises as fs } from 'node:fs';
import { join } from 'node:path';
import { usingSupabase } from '../drills/store';
import type { AccountRow, TeamRow } from './summary';

// Admin → Conversions storage (decision 0066). Brett only: the SQL functions check can_see_analytics().
// Throws 'conversions-migration-missing' before 20261209000000_conversions.sql has run.

export interface ConversionsStore {
  accounts(): Promise<AccountRow[]>;
  teams(): Promise<TeamRow[]>;
  isInternal(code: string): Promise<boolean>;
  setInternal(code: string, internal: boolean): Promise<void>;
}

export async function getConversionsStore(): Promise<ConversionsStore> {
  return usingSupabase() ? new SupabaseConversionsStore() : new LocalConversionsStore();
}

const missing = (e: { code?: string; message: string }) => e.code === 'PGRST202' || e.code === '42P01' || e.code === '42883' || e.code === '42703' || /does not exist|could not find the function/i.test(e.message);

class SupabaseConversionsStore implements ConversionsStore {
  private async db() {
    const { supabaseServer } = await import('../supabase/server');
    return supabaseServer();
  }

  async accounts(): Promise<AccountRow[]> {
    const { data, error } = await (await this.db()).rpc('conversion_accounts');
    if (error) throw new Error(missing(error) ? 'conversions-migration-missing' : error.message);
    type Row = { code: string | null; created_on: string; internal: boolean; invited: boolean; traced: boolean; source: string | null; landing: string | null; teams_made: number; teams_joined: number; first_team_on: string | null; planned: boolean; ran_practice: boolean; first_practice_on: string | null; first_name: string | null; method: string; practices_run: number; last_active_on: string | null; survey_answered: boolean; notes: number; unsubscribed: boolean; team_name: string | null; team_role: string | null; team_joined_on: string | null; team_age: string | null };
    return ((data ?? []) as Row[]).map((r) => ({ code: r.code, createdOn: r.created_on, internal: r.internal, invited: r.invited, traced: r.traced, source: r.source, landing: r.landing, teamsMade: r.teams_made, teamsJoined: r.teams_joined, firstTeamOn: r.first_team_on, planned: r.planned, ranPractice: r.ran_practice, firstPracticeOn: r.first_practice_on, firstName: r.first_name, method: r.method === 'google' ? ('google' as const) : ('email' as const), practicesRun: r.practices_run, lastActiveOn: r.last_active_on, surveyAnswered: r.survey_answered, notes: r.notes, unsubscribed: r.unsubscribed, teamName: r.team_name, teamRole: r.team_role, teamJoinedOn: r.team_joined_on, teamAge: r.team_age }));
  }

  async teams(): Promise<TeamRow[]> {
    const { data, error } = await (await this.db()).rpc('conversion_teams');
    if (error) throw new Error(missing(error) ? 'conversions-migration-missing' : error.message);
    type Row = { created_on: string; age_group: string; ice: string; head_code: string | null; internal: boolean; coaches: number; planned: boolean; ran_practice: boolean; first_practice_on: string | null; practices_run: number; name: string; skaters: number; creator_name: string | null; last_practice_on: string | null; source: string | null; traced: boolean; invited: boolean };
    return ((data ?? []) as Row[]).map((r) => ({ createdOn: r.created_on, ageGroup: r.age_group, ice: r.ice, headCode: r.head_code, internal: r.internal, coaches: r.coaches, planned: r.planned, ranPractice: r.ran_practice, firstPracticeOn: r.first_practice_on, practicesRun: r.practices_run, name: r.name, skaters: r.skaters, creatorName: r.creator_name, lastPracticeOn: r.last_practice_on, source: r.source, traced: r.traced, invited: r.invited }));
  }

  async isInternal(code: string): Promise<boolean> {
    const { data, error } = await (await this.db()).from('research_people').select('internal').eq('code', code).maybeSingle();
    if (error) throw new Error(missing(error) ? 'conversions-migration-missing' : error.message);
    return Boolean((data as { internal?: boolean } | null)?.internal);
  }

  async setInternal(code: string, internal: boolean): Promise<void> {
    const { error } = await (await this.db()).from('research_people').update({ internal }).eq('code', code);
    if (error) throw new Error(missing(error) ? 'conversions-migration-missing' : error.message);
  }
}

// Local mode: made-up rows (research codes only) spread over the weeks since open sign-up, so the page can be built and screenshotted.
const FILE = join(process.cwd(), '.local', 'conversions-internal.json');
async function readInternal(): Promise<string[]> {
  try {
    return JSON.parse(await fs.readFile(FILE, 'utf8')) as string[];
  } catch {
    return [];
  }
}

export function sampleAccounts(now: Date): AccountRow[] {
  const day = (ago: number) => new Date(now.getTime() - ago * 86_400_000).toISOString().slice(0, 10);
  // [days ago, first name, source, invited, method, team name, age, practices run, notes, survey, unsubscribed]
  type Spec = [number, string | null, string | null, boolean, 'google' | 'email', string | null, string, number, number, boolean, boolean];
  const spec: Spec[] = [
    [1, 'Adam', 'google.com', false, 'google', 'Angry Birds', 'U7', 0, 0, false, false],
    [1, 'Dustin', null, false, 'email', 'Blazing Bulls U7', 'U7', 0, 0, false, false],
    [6, null, 'chatgpt.com', false, 'email', 'U7 Kings', 'U7', 0, 0, false, false],
    [10, 'Sam', 'google.com', false, 'google', 'Wildcats U13C3', 'U13', 1, 1, true, false],
    [11, null, 'share', false, 'google', 'Fire Hawks', 'U7', 1, 0, true, false],
    [18, 'Kyle', 'invite', true, 'email', 'Avalanche U7', 'U7', 5, 0, false, false],
    [19, 'Kyle', 'google.com', false, 'email', null, 'U7', 0, 0, false, false],
    [20, 'Ryan', 'facebook.com', false, 'email', 'Testing', 'U7', 1, 0, true, false],
    [22, 'Chad', 'google.com', false, 'email', null, 'U7', 0, 0, false, false],
    [26, 'Brad', null, true, 'email', 'Avalanche U7', 'U7', 10, 0, false, false],
    [30, 'Bryan', null, true, 'email', 'Avalanche U7', 'U7', 10, 0, false, true],
  ];
  return spec.map(([ago, firstName, source, invited, method, teamName, age, runs, notes, survey, unsub], i) => ({
    code: `c-${String(131 - i).padStart(4, '0')}`, createdOn: day(ago), internal: i === 10, invited, traced: source !== null, source, landing: source ? '/' : null,
    teamsMade: teamName && !invited ? 1 : 0, teamsJoined: invited ? 1 : 0, firstTeamOn: teamName ? day(Math.max(ago - 1, 0)) : null, planned: runs > 0 || i === 2, ranPractice: runs > 0, firstPracticeOn: runs > 0 ? day(Math.max(ago - 3, 0)) : null,
    firstName, method, practicesRun: runs, lastActiveOn: runs > 0 ? day(Math.max(ago - 5, 0)) : ago < 5 ? day(0) : null, surveyAnswered: survey, notes, unsubscribed: unsub,
    teamName, teamRole: teamName ? (invited ? 'coach' : 'head_coach') : null, teamJoinedOn: teamName ? day(Math.max(ago - 1, 0)) : null, teamAge: teamName ? age : null,
  }));
}

class LocalConversionsStore implements ConversionsStore {
  async accounts() {
    const internal = await readInternal();
    return sampleAccounts(new Date()).map((r) => ({ ...r, internal: r.internal || internal.includes(r.code ?? '') }));
  }
  async teams(): Promise<TeamRow[]> {
    return (await this.accounts())
      .filter((a) => a.teamsMade > 0 && a.teamName)
      .map((a) => ({ createdOn: a.firstTeamOn ?? a.createdOn, ageGroup: a.teamAge ?? 'U7', ice: 'half', headCode: a.code, internal: a.internal, coaches: a.practicesRun > 1 ? 2 : 1, planned: a.planned, ranPractice: a.ranPractice, firstPracticeOn: a.firstPracticeOn, practicesRun: a.practicesRun, name: a.teamName ?? '', skaters: 8 + (a.practicesRun % 6), creatorName: a.firstName, lastPracticeOn: a.lastActiveOn, source: a.source, traced: a.traced, invited: false }));
  }
  async isInternal(code: string) {
    return (await readInternal()).includes(code);
  }
  async setInternal(code: string, internal: boolean) {
    const now = new Set(await readInternal());
    if (internal) now.add(code);
    else now.delete(code);
    await fs.mkdir(join(process.cwd(), '.local'), { recursive: true });
    await fs.writeFile(FILE, JSON.stringify([...now]));
  }
}
