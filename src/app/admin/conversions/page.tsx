import Link from 'next/link';
import { requireAnalytics } from '@/lib/auth';
import { getConversionsStore } from '@/lib/conversions/store';
import { ACCOUNT_STAGE, ACCOUNT_STEPS, accountFlags, accountFunnel, ago, channelOfAccount, dailyCounts, daysAgo, filterAccounts, recentVsBefore, sortAccounts, stepReached, type AccountRow } from '@/lib/conversions/summary';
import { PRESETS, cleanParams, hrefFor, listOf, periodOf, sortOf, stuckOf, type Raw } from '@/lib/conversions/params';
import { CHANNELS, vanDay } from '@/lib/site/summary';
import { tabCounts } from './counts';
import { FilterPill } from './filters';
import { Applied, ExportButton, FunnelPips, Heading, HeaderCard, InternalSwitch, MissingSql, Pips, SortHeader, TrendChart, ViewTabs, shortDay, td, th } from './parts';

export const dynamic = 'force-dynamic';

// Admin → Conversions → Accounts (decision 0066, mock “Accounts”). Brett only. Every filter is a link or a pill that
// changes the address, so the view can be reloaded and shared. Counts sit beside percentages because the numbers are small.
const BASE = '/admin/conversions';
const AGES = ['U5', 'U6', 'U7', 'U8', 'U9', 'U11', 'U13'];

const nameOf = (r: AccountRow) => r.firstName ?? r.code ?? 'No code';

export default async function ConversionsPage({ searchParams }: { searchParams: Promise<Raw> }) {
  await requireAnalytics(BASE);
  const p = cleanParams(await searchParams);
  const includeInternal = p.internal === '1';
  const today = vanDay(new Date());

  let all: AccountRow[] = [];
  let missing = false;
  try {
    all = await (await getConversionsStore()).accounts();
  } catch (e) {
    if (e instanceof Error && e.message === 'conversions-migration-missing') missing = true;
    else throw e;
  }
  const first = all.map((r) => r.createdOn).sort()[0];
  const { range, from, to } = periodOf(p, new Date(), first);
  const stuck = stuckOf(p, ACCOUNT_STEPS.length);
  const channels = listOf(p.channel);
  const ages = listOf(p.age);
  const team = p.team === 'has' || p.team === 'none' ? p.team : undefined;

  const counted = filterAccounts(all, { internal: includeInternal });
  const inRange = filterAccounts(all, { from, to, internal: includeInternal });
  const view = filterAccounts(inRange, { channels, team, ages });
  const funnel = accountFunnel(view);
  const rows = sortAccounts(filterAccounts(view, { stuck, q: p.q }), sortOf(p));
  const days = dailyCounts(view.map((r) => r.createdOn), from, to);
  const recent = recentVsBefore(counted.map((r) => r.createdOn), today);
  const hidden = all.filter((r) => r.internal).length;
  const young = view.filter((r) => daysAgo(r.createdOn, today) < 7).length;
  const tabs = await tabCounts();

  const cur = Object.fromEntries(Object.entries(p).filter(([, v]) => v)) as Record<string, string>;
  const channelOptions = [...CHANNELS, 'Invited to a team', 'Not traced'].map((c) => ({ value: c, label: c, count: inRange.filter((r) => channelOfAccount(r) === c).length })).filter((o) => o.count > 0 || channels.includes(o.value));
  const applied = [
    ...channels.map((c) => ({ label: `Source: ${c}`, clear: hrefFor(BASE, p, { channel: channels.filter((x) => x !== c).join(',') || undefined, stuck: undefined }) })),
    team && { label: team === 'has' ? 'Has a team' : 'No team yet', clear: hrefFor(BASE, p, { team: undefined }) },
    ...ages.map((a) => ({ label: `Age group: ${a}`, clear: hrefFor(BASE, p, { age: ages.filter((x) => x !== a).join(',') || undefined }) })),
    stuck !== undefined && { label: `Stuck at “${ACCOUNT_STEPS[stuck]}”`, clear: hrefFor(BASE, p, { stuck: undefined }) },
    p.q && { label: `Search “${p.q}”`, clear: hrefFor(BASE, p, { q: undefined }) },
  ].filter(Boolean) as { label: string; clear: string }[];
  const sort = sortOf(p);

  return (
    <div className="flex flex-col gap-8 pb-16">
      <Heading title="Conversions" sub={`Visible to Brett only · ${counted.length} account${counted.length === 1 ? '' : 's'}${first ? ` since ${shortDay(first)}` : ''}${hidden && !includeInternal ? ` · ${hidden} internal left out` : ''}`}>
        <FilterPill label="Created" param="range" options={PRESETS.map(([value, label]) => ({ value, label }))} selected={[range]} display={PRESETS.find(([k]) => k === range)?.[1]} base={BASE} current={cur} single applyNow />
        <ExportButton href={hrefFor(`${BASE}/csv`, p, { view: undefined })} />
      </Heading>
      <ViewTabs active="accounts" counts={tabs} />
      {missing ? (
        <MissingSql />
      ) : (
        <>
          <section aria-label="Filters" className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <FilterPill label="Source" param="channel" options={channelOptions} selected={channels} base={BASE} current={cur} />
              <FilterPill label="Team" param="team" options={[{ value: 'has', label: 'Has a team', count: inRange.filter((r) => r.teamsMade + r.teamsJoined > 0).length }, { value: 'none', label: 'No team yet', count: inRange.filter((r) => r.teamsMade + r.teamsJoined === 0).length }]} selected={team ? [team] : []} display={team ? (team === 'has' ? 'Has a team' : 'No team yet') : undefined} base={BASE} current={cur} single applyNow />
              <FilterPill label="Age group" param="age" options={AGES.map((a) => ({ value: a, label: a, count: inRange.filter((r) => r.teamAge === a).length }))} selected={ages} base={BASE} current={cur} />
              <span className="ml-auto"><InternalSwitch on={!includeInternal} count={hidden} href={hrefFor(BASE, p, { internal: includeInternal ? undefined : '1' })} /></span>
            </div>
            <Applied items={applied} clearAll={applied.length > 1 ? hrefFor(BASE, { range: p.range, internal: p.internal }, {}) : undefined} />
          </section>

          <section aria-label="Summary" className="grid items-start gap-x-10 gap-y-8 lg:grid-cols-[minmax(0,300px)_minmax(0,1fr)]">
            <HeaderCard label="Accounts created" total={view.length} recent={recent} funnel={funnel} overallOf="accounts went from sign-up to a second practice" />
            <TrendChart title="Accounts created" noun="Accounts created" days={days} from={from} to={to} mode={p.chart === 'weekly' ? 'weekly' : 'total'} p={p} base={BASE} />
          </section>

          <FunnelPips funnel={funnel} base={BASE} p={p} stuck={stuck} noun="accounts" />
          <p className="-mt-4 text-[13px] text-ink-200">{young} of these accounts {young === 1 ? 'is' : 'are'} under 7 days old and still getting started. Select a step to list those that got there and went no further.</p>

          <section aria-labelledby="accounts-title" className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 id="accounts-title" className="text-lg font-semibold">
                Accounts <span className="font-mono text-sm font-normal text-ink-200">{rows.length} shown, {sort === 'created' ? 'newest first' : sort === 'practices' ? 'most practices first' : 'most recently active first'}</span>
              </h2>
              <form action={BASE} method="get" role="search" className="flex items-center gap-2">
                {(['range', 'channel', 'team', 'age', 'stuck', 'internal', 'sort', 'chart'] as const).map((k) => (p[k] ? <input key={k} type="hidden" name={k} value={p[k]} /> : null))}
                <label htmlFor="q" className="sr-only">Search by name, team or code</label>
                <input id="q" name="q" type="search" defaultValue={p.q ?? ''} placeholder="Search name, team or code" className="min-h-11 w-72 max-w-full rounded-lg border border-border-200 bg-surface-200 px-3 text-sm" />
              </form>
            </div>
            {rows.length === 0 ? (
              <p className="text-sm text-ink-200">{all.length ? <>No accounts match. <Link href={hrefFor(BASE, { range: p.range }, {})} className="text-rink-100 hover:underline">Clear filters</Link></> : 'No accounts yet. New accounts appear here.'}</p>
            ) : (
              <>
                <ul className="flex flex-col md:hidden">
                  {rows.map((r, i) => (
                    <li key={`${r.code}-${i}`} className="flex flex-col gap-1.5 border-t border-border-100 py-4">
                      <span className="flex flex-wrap items-baseline justify-between gap-2">
                        {r.code ? <Link href={`/admin/coaches/${r.code}`} className="font-semibold text-rink-100 hover:underline">{nameOf(r)}</Link> : <span className="font-semibold">{nameOf(r)}</span>}
                        <span className="font-mono text-xs text-ink-200">{shortDay(r.createdOn)} · {ago(daysAgo(r.createdOn, today))}</span>
                      </span>
                      <span className="font-mono text-xs text-ink-200">{r.code}{r.internal ? ' · internal' : ''}</span>
                      <span className="text-[13px] text-ink-200">{channelOfAccount(r)} · {r.method === 'google' ? 'Google' : 'Email'}</span>
                      <span className="text-sm">{r.teamName ?? 'No team yet'}</span>
                      <Pips reached={stepReached(r)} label={ACCOUNT_STAGE[stepReached(r)]} />
                    </li>
                  ))}
                </ul>
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full border-collapse text-sm">
                    <thead>
                      <tr className="text-left text-ink-200">
                        <th scope="col" className={th}>Coach</th>
                        <SortHeader label="Created" k="created" current={sort} href={hrefFor(BASE, p, { sort: undefined })} />
                        <th scope="col" className={th}>How they came</th>
                        <th scope="col" className={th}>Team</th>
                        <th scope="col" className={th}>Progress</th>
                        <SortHeader label="Practices" k="practices" current={sort} href={hrefFor(BASE, p, { sort: 'practices' })} align="right" />
                        <SortHeader label="Last active" k="last" current={sort} href={hrefFor(BASE, p, { sort: 'last' })} align="right" />
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((r, i) => {
                        const flags = [...accountFlags(r, all), ...(r.surveyAnswered ? ['Survey answered'] : []), ...(r.notes ? [`${r.notes} note${r.notes === 1 ? '' : 's'}`] : []), ...(r.unsubscribed ? ['Unsubscribed'] : [])];
                        const at = stepReached(r);
                        const noTeam = r.teamsMade + r.teamsJoined === 0;
                        return (
                          <tr key={`${r.code}-${i}`}>
                            <td className={td}>
                              <span className="flex flex-col gap-1">
                                {r.code ? <Link href={`/admin/coaches/${r.code}`} className="font-semibold text-rink-100 hover:underline">{nameOf(r)}</Link> : <span className="font-semibold">{nameOf(r)}</span>}
                                <span className="font-mono text-xs text-ink-200">{r.code}{r.internal ? ' · internal' : ''}</span>
                                {flags.length > 0 && <span className="flex flex-wrap gap-1">{flags.map((f) => <span key={f} className="rounded border border-border-200 px-1.5 py-0.5 text-xs">{f}</span>)}</span>}
                              </span>
                            </td>
                            <td className={td}><span className="font-mono">{shortDay(r.createdOn)}</span><br /><span className="text-[13px] text-ink-200">{ago(daysAgo(r.createdOn, today))}</span></td>
                            <td className={td}>{channelOfAccount(r)}<br /><span className="text-[13px] text-ink-200">{r.method === 'google' ? 'Google' : 'Email'}</span></td>
                            <td className={td}>
                              {noTeam ? (
                                <><span>No team yet</span><br /><span className="text-[13px] text-whistle-100">{daysAgo(r.createdOn, today)} days without one</span></>
                              ) : (
                                <><span>{r.teamName}</span><br /><span className="text-[13px] text-ink-200">{r.teamRole === 'head_coach' ? 'Created' : 'Joined'} {r.teamJoinedOn ? shortDay(r.teamJoinedOn) : ''}{r.teamRole === 'head_coach' ? '' : ' by link'}</span></>
                              )}
                            </td>
                            <td className={td}><Pips reached={at} label={ACCOUNT_STAGE[at]} /></td>
                            <td className={`${td} text-right font-mono`}>{r.practicesRun}</td>
                            <td className={`${td} text-right font-mono`}>{r.lastActiveOn ? shortDay(r.lastActiveOn) : <span className="font-body text-ink-200">Not yet</span>}</td>
                          </tr>
                        );
                      })}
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
