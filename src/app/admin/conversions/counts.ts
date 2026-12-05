import 'server-only';
import { getConversionsStore } from '@/lib/conversions/store';
import { getSiteStore } from '@/lib/site/store';

/** The three tab counts (all time, internal left out). A missing migration counts as 0 so the tabs still render. */
export async function tabCounts() {
  const store = await getConversionsStore();
  const safe = async <T,>(f: () => Promise<T[]>) => {
    try {
      return await f();
    } catch {
      return [] as T[];
    }
  };
  const [a, t, w] = await Promise.all([safe(() => store.accounts()), safe(() => store.teams()), safe(async () => (await (await getSiteStore()).waitlist()).filter((x) => x.kind === 'association'))]);
  return { accounts: a.filter((r) => !r.internal).length, teams: t.filter((r) => !r.internal).length, associations: w.length };
}
