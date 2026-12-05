import { requireAnalytics } from '@/lib/auth';
import { getConversionsStore } from '@/lib/conversions/store';
import { accountsCsv, teamsCsv } from '@/lib/conversions/csv';
import { cleanParams, listOf, periodOf, stuckOf, type Raw } from '@/lib/conversions/params';
import { ACCOUNT_STEPS, TEAM_STEPS, channelOfAccount, filterAccounts, filterTeams } from '@/lib/conversions/summary';

// Download the rows behind a Conversions view (decision 0066): ?view=teams for teams, else accounts, with the same
// filters as the page. Brett only. Research codes and days only, never emails; never cached.
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  await requireAnalytics('/admin/conversions');
  const url = new URL(req.url);
  const raw: Raw = Object.fromEntries([...new Set(url.searchParams.keys())].map((k) => [k, url.searchParams.getAll(k)]));
  const p = cleanParams(raw);
  const store = await getConversionsStore();
  const teams = p.view === 'teams';
  const first = (teams ? await store.teams().catch(() => []) : await store.accounts().catch(() => [])).map((r) => r.createdOn).sort()[0];
  const { from, to } = periodOf(p, new Date(), first);
  const internal = p.internal === '1';
  let body: string;
  try {
    body = teams
      ? teamsCsv(filterTeams(await store.teams(), { from, to, internal, channels: listOf(p.channel), ages: listOf(p.age), coaches: p.coaches === '1' || p.coaches === '2' ? p.coaches : undefined, stuck: stuckOf(p, TEAM_STEPS.length), q: p.q }))
      : accountsCsv(filterAccounts(await store.accounts(), { from, to, internal, channels: listOf(p.channel), team: p.team === 'has' || p.team === 'none' ? p.team : undefined, ages: listOf(p.age), stuck: stuckOf(p, ACCOUNT_STEPS.length), q: p.q }), channelOfAccount);
  } catch (e) {
    if (e instanceof Error && e.message === 'conversions-migration-missing') return new Response('Run the conversions migration first.', { status: 409 });
    throw e;
  }
  return new Response(body, {
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': `attachment; filename="firstpass-${teams ? 'teams' : 'accounts'}-${to}.csv"`,
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
    },
  });
}
