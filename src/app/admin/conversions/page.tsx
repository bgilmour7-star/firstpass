import Link from 'next/link';
import { requireAnalytics } from '@/lib/auth';
import { getConversionsStore } from '@/lib/conversions/store';
import { ACCOUNT_STEPS, accountFunnel, channelOfAccount, dailyCounts, filterAccounts, change, stepReached, type AccountRow } from '@/lib/conversions/summary';
import { OPEN, cleanParams, hrefFor, periodOf, stuckOf, type Raw } from '@/lib/conversions/params';
import { CHANNELS, vanDay } from '@/lib/site/summary';
import { Applied, Download, FunnelList, Heading, MissingSql, Period, Summary, Wrap, Yes, chip, shortDay, td, th } from './parts';

export const dynamic = 'force-dynamic';

// Admin → Conversions → Accounts (decision 0066). Brett only. Every filter is a link or a GET form, so the
// view lives in the address. Counts sit beside percentages because the numbers are small.
const BASE = '/admin/conversions';

export default async function ConversionsPage({ searchParams }: { searchParams: Promise<Raw> }) {
  await requireAnalytics(BASE);
  const p = cleanParams(await searchParams);
  const { range, from, to } = periodOf(p);
  const stuck = stuckOf(p, ACCOUNT_STEPS.length);
  const includeInternal = p.internal === '1';

  let all: AccountRow[] = [];
  let missing = false;
  try {
    all = await (await getConversionsStore()).accounts();
  } catch (e) {
    if (e instanceof Error && e.message === 'conversions-migration-missing') missing = true;
    else throw e;
  }

  const inRange = filterAccounts(all, { from, to, internal: includeInternal });
  const funnel = accountFunnel(inRange);
  const rows = filterAccounts(all, { from, to, internal: includeInternal, channel: p.channel, stuck, q: p.q });
  const days = dailyCounts(inRange.map((r) => r.createdOn), from, to);
  // The period before this one, same length, for "↑ 12%".
  const prevTo = vanDay(new Date(Date.parse(`${from}T12:00:00Z`) - 86_400_000));
  const prevFrom = vanDay(new Date(Date.parse(`${from}T12:00:00Z`) - days.length * 86_400_000));
  const prev = prevFrom >= OPEN ? filterAccounts(all, { from: prevFrom, to: prevTo, internal: includeInternal }).length : 0;

  const channels = [...CHANNELS, 'Invited to a team', 'Not traced'].map((c) => ({ c, n: inRange.filter((r) => channelOfAccount(r) === c).length })).filter((x) => x.n > 0);
  const applied = [
    p.channel && { label: p.channel, clear: hrefFor(BASE, p, { channel: undefined }) },
    stuck !== undefined && { label: `Stuck at “${ACCOUNT_STEPS[stuck]}”`, clear: hrefFor(BASE, p, { stuck: undefined }) },
    p.q && { label: `Code “${p.q}”`, clear: hrefFor(BASE, p, { q: undefined }) },
  ].filter(Boolean) as { label: string; clear: string }[];

  return (
    <div className="flex flex-col gap-8 pb-16">
      <Heading title="Conversions" from={from} to={to} internal={includeInternal} />
      {missing ? (
        <MissingSql />
      ) : (
        <>
          <Period base={BASE} p={p} range={range} internal={includeInternal} />
          <Summary funnel={funnel} noun="accounts ran a practice" made="Accounts made" delta={change(inRange.length, prev)} days={days} from={from} to={to} />
          <FunnelList funnel={funnel} base={BASE} p={p} stuck={stuck} noun="accounts" />

          <section aria-label="Filters" className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {channels.map(({ c, n }) => (
                <Link key={c} href={hrefFor(BASE, p, { channel: p.channel === c ? undefined : c })} aria-current={p.channel === c ? 'true' : undefined} className={chip(p.channel === c)}>
                  {c} <span className="font-mono text-xs">{n}</span>
                </Link>
              ))}
              <form action={BASE} method="get" className="ml-auto flex items-center gap-2">
                {(['range', 'channel', 'stuck', 'internal'] as const).map((k) => (p[k] ? <input key={k} type="hidden" name={k} value={p[k]} /> : null))}
                <label htmlFor="q" className="sr-only">Search by research code</label>
                <input id="q" name="q" defaultValue={p.q ?? ''} placeholder="Code, e.g. c-0104" className="min-h-11 rounded-lg border border-border-100 bg-surface-100 px-3 font-mono text-sm" />
                <button className="min-h-11 rounded-lg border border-border-100 px-3.5 text-sm">Search</button>
              </form>
            </div>
            <Applied items={applied} />
          </section>

          <section aria-labelledby="accounts-title" className="flex flex-col gap-2">
            <div className="flex items-baseline justify-between gap-3">
              <h2 id="accounts-title" className="text-lg font-semibold">
                Accounts <span className="font-mono text-sm font-normal text-ink-200">{rows.length}</span>
              </h2>
              <Download href={hrefFor(`${BASE}/csv`, p, { view: undefined })} />
            </div>
            {rows.length === 0 ? (
              <p className="text-sm text-ink-200">No accounts match. {applied.length ? 'Remove a filter above.' : 'New accounts appear here.'}</p>
            ) : (
              <>
                <ul className="flex flex-col md:hidden">
                  {rows.map((r, i) => (
                    <li key={`${r.code}-${i}`} className="border-t border-border-100">
                      <Wrap link={r.code ? `/admin/coaches/${r.code}` : null} card>
                        <span className="font-semibold text-rink-100">
                          <span className="font-mono">{r.code ?? 'No code'}</span> <span className="text-xs font-normal text-ink-200">{shortDay(r.createdOn)}{r.internal ? ' · internal' : ''}</span>
                        </span>
                        <span className="text-[13px] text-ink-200">{channelOfAccount(r)} · {ACCOUNT_STEPS[stepReached(r)]}</span>
                        <span className="font-mono text-xs text-ink-200">{[r.firstTeamOn && `Team ${shortDay(r.firstTeamOn)}`, r.firstPracticeOn && `Ran ${shortDay(r.firstPracticeOn)}`].filter(Boolean).join(' · ')}</span>
                      </Wrap>
                    </li>
                  ))}
                </ul>
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full border-collapse text-sm">
                    <thead>
                      <tr className="text-left text-ink-200">
                        {['Account', 'Made', 'Came from', 'Team', 'Planned', 'Ran a practice'].map((h) => (
                          <th key={h} scope="col" className={th}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((r, i) => (
                        <tr key={`${r.code}-${i}`}>
                          <td className={`${td} font-mono`}>
                            {r.code ? <Link href={`/admin/coaches/${r.code}`} className="text-rink-100 hover:underline">{r.code}</Link> : '–'}
                            {r.internal && <span className="ml-2 font-body text-xs text-ink-200">internal</span>}
                          </td>
                          <td className={`${td} font-mono`}>{shortDay(r.createdOn)}</td>
                          <td className={td}>{channelOfAccount(r)}</td>
                          <td className={`${td} font-mono`}>{r.firstTeamOn ? shortDay(r.firstTeamOn) : <span className="text-ink-200">–</span>}</td>
                          <td className={td}><Yes on={r.planned} /></td>
                          <td className={`${td} font-mono`}>{r.firstPracticeOn ? shortDay(r.firstPracticeOn) : <span className="text-ink-200">–</span>}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </section>
        </>
      )}
    </div>
  );
}
