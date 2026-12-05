import 'server-only';
import { cache } from 'react';
import { getConversionsStore } from './store';
import type { AccountRow, TeamRow } from './summary';
import { getSiteStore } from '@/lib/site/store';

// Reads shared by a Conversions page and its tab counts (build plan 10.2, applied to admin). cache() runs
// each once per request, so a page and its tabs share one database call. Rendering only: server actions
// read the stores directly. A missing migration comes back as `missing`, not as an error.
type Read<T> = { rows: T[]; missing: boolean };

const read = async <T,>(f: () => Promise<T[]>): Promise<Read<T>> => {
  try {
    return { rows: await f(), missing: false };
  } catch (e) {
    if (e instanceof Error && e.message === 'conversions-migration-missing') return { rows: [], missing: true };
    throw e;
  }
};

export const readAccounts = cache((): Promise<Read<AccountRow>> => read(async () => (await getConversionsStore()).accounts()));
export const readTeams = cache((): Promise<Read<TeamRow>> => read(async () => (await getConversionsStore()).teams()));
export const readAssociations = cache(async () => (await (await getSiteStore()).waitlist()).filter((w) => w.kind === 'association'));

/** The three tab counts (all time, internal left out). A missing migration counts as 0 so the tabs still render. */
export async function tabCounts() {
  const [a, t, w] = await Promise.all([readAccounts().catch(() => ({ rows: [] as AccountRow[] })), readTeams().catch(() => ({ rows: [] as TeamRow[] })), readAssociations().catch(() => [])]);
  return { accounts: a.rows.filter((r) => !r.internal).length, teams: t.rows.filter((r) => !r.internal).length, associations: w.length };
}
