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
  isInternal(personId: string): Promise<boolean>;
  setInternal(personId: string, internal: boolean): Promise<void>;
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
    type Row = { code: string | null; created_on: string; internal: boolean; invited: boolean; traced: boolean; source: string | null; landing: string | null; teams_made: number; teams_joined: number; first_team_on: string | null; planned: boolean; ran_practice: boolean; first_practice_on: string | null };
    return ((data ?? []) as Row[]).map((r) => ({ code: r.code, createdOn: r.created_on, internal: r.internal, invited: r.invited, traced: r.traced, source: r.source, landing: r.landing, teamsMade: r.teams_made, teamsJoined: r.teams_joined, firstTeamOn: r.first_team_on, planned: r.planned, ranPractice: r.ran_practice, firstPracticeOn: r.first_practice_on }));
  }

  async teams(): Promise<TeamRow[]> {
    const { data, error } = await (await this.db()).rpc('conversion_teams');
    if (error) throw new Error(missing(error) ? 'conversions-migration-missing' : error.message);
    type Row = { created_on: string; age_group: string; ice: string; head_code: string | null; internal: boolean; coaches: number; planned: boolean; ran_practice: boolean; first_practice_on: string | null; practices_run: number };
    return ((data ?? []) as Row[]).map((r) => ({ createdOn: r.created_on, ageGroup: r.age_group, ice: r.ice, headCode: r.head_code, internal: r.internal, coaches: r.coaches, planned: r.planned, ranPractice: r.ran_practice, firstPracticeOn: r.first_practice_on, practicesRun: r.practices_run }));
  }

  async isInternal(personId: string): Promise<boolean> {
    const { data, error } = await (await this.db()).from('research_people').select('internal').eq('id', personId).maybeSingle();
    if (error) throw new Error(missing(error) ? 'conversions-migration-missing' : error.message);
    return Boolean((data as { internal?: boolean } | null)?.internal);
  }

  async setInternal(personId: string, internal: boolean): Promise<void> {
    const { error } = await (await this.db()).from('research_people').update({ internal }).eq('id', personId);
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
  // [days ago, channel source, invited, teams made, planned, ran]
  const spec: [number, string | null, boolean, number, boolean, boolean][] = [
    [1, 'google.com', false, 0, false, false], [2, null, false, 0, false, false], [3, 'chatgpt.com', false, 1, true, false], [5, 'google.com', false, 1, true, true],
    [6, 'share', false, 1, false, false], [8, null, true, 0, false, false], [9, 'facebook.com', false, 1, true, true], [12, 'google.com', false, 1, true, false],
    [15, 'invite', true, 0, false, false], [18, 'google.com', false, 1, true, true], [20, null, false, 0, false, false],
  ];
  return spec.map(([ago, source, invited, made, planned, ran], i) => ({
    code: `c-${String(120 + i).padStart(4, '0')}`, createdOn: day(ago), internal: i === 10, invited, traced: source !== null, source, landing: source ? '/' : null,
    teamsMade: made, teamsJoined: invited ? 1 : 0, firstTeamOn: made || invited ? day(ago - 1) : null, planned, ranPractice: ran, firstPracticeOn: ran ? day(Math.max(ago - 3, 0)) : null,
  }));
}

class LocalConversionsStore implements ConversionsStore {
  async accounts() {
    const internal = await readInternal();
    return sampleAccounts(new Date()).map((r) => ({ ...r, internal: r.internal || internal.includes(r.code ?? '') }));
  }
  async teams(): Promise<TeamRow[]> {
    return (await this.accounts())
      .filter((a) => a.teamsMade > 0)
      .map((a) => ({ createdOn: a.firstTeamOn ?? a.createdOn, ageGroup: 'U7', ice: 'half', headCode: a.code, internal: a.internal, coaches: 2, planned: a.planned, ranPractice: a.ranPractice, firstPracticeOn: a.firstPracticeOn, practicesRun: a.ranPractice ? 2 : 0 }));
  }
  async isInternal(personId: string) {
    return (await readInternal()).includes(personId);
  }
  async setInternal(personId: string, internal: boolean) {
    const now = new Set(await readInternal());
    if (internal) now.add(personId);
    else now.delete(personId);
    await fs.mkdir(join(process.cwd(), '.local'), { recursive: true });
    await fs.writeFile(FILE, JSON.stringify([...now]));
  }
}
