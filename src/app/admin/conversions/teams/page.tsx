import Link from 'next/link';
import { requireAnalytics } from '@/lib/auth';
import { getConversionsStore } from '@/lib/conversions/store';
import { TEAM_STAGE, TEAM_STEPS, ago, channelOfTeam, dailyCounts, daysAgo, filterTeams, recentVsBefore, sortTeams, teamFlags, teamFunnel, teamStepReached, type TeamRow } from '@/lib/conversions/summary';
import { PRESETS, cleanParams, hrefFor, listOf, periodOf, sortOf, stuckOf, type Raw } from '@/lib/conversions/params';
import { CHANNELS, vanDay } from '@/lib/site/summary';
import { tabCounts } from '../counts';
import { FilterPill } from '../filters';
import { Applied, ExportButton, FunnelPips, Heading, HeaderCard, InternalSwitch, MissingSql, Pips, SortHeader, TrendChart, ViewTabs, shortDay, td, th } from '../parts';

export const dynamic = 'force-dynamic';

// Admin → Conversions → Teams (decision 0066, mock “Teams”): each team made, whether it planned, ran and ran again.
// Brett only. “Added a second coach” sits apart from the funnel because it isn't a step a team has to take.
const BASE = '/admin/conversions/teams';
const AGES = ['U5', 'U6', 'U7', 'U8', 'U9', 'U11', 'U13'];

export default async function TeamsPage({ searchParams }: { searchParams: Promise<Raw> }) {
  await requireAnalytics(BASE);
  const p = cleanParams(await searchParams);
  const includeInternal = p.internal === '1';
  const today = vanDay(new Date());

  let all: TeamRow[] = [];
  let missing = false;
  try {
    all = await (await getConversionsStore()).teams();
  } catch (e) {
    if (e instanceof Error && e.message === 'conversions-migration-missing') missing = true;
    else throw e;
  }
  const first = all.map((r) => r.createdOn).sort()[0];
  const { range, from, to } = periodOf(p, new Date(), first);
  const stuck = stuckOf(p, TEAM_STEPS.length);
  const channels = listOf(p.channel);
  const ages = listOf(p.age);
  const coaches = p.coaches === '1' || p.coaches === '2' ? p.coaches : undefined;

  const counted = filterTeams(all, { internal: includeInternal });
  const inRange = filterTeams(all, { from, to, internal: includeInternal });
  const view = filterTeams(inRange, { channels, ages, coaches });
  const funnel = teamFunnel(view);
  const rows = sortTeams(filterTeams(view, { stuck, q: p.q }), sortOf(p));
  const days = dailyCounts(view.map((r) => r.createdOn), from, to);
  const recent = recentVsBefore(counted.map((r) => r.createdOn), today);
  const hidden = all.filter((r) => r.internal).length;
  const young = view.filter((r) => daysAgo(r.createdOn, today) < 7).length;
  const tabs = await tabCounts();
  const sort = sortOf(p);

  const cur = Object.fromEntries(Object.entries(p).filter(([, v]) => v)) as Record<string, string>;
  const channelOptions = [...CHANNELS, 'Invited to a team', 'Not traced'].map((c) => ({ value: c, label: c, count: inRange.filter((r) => channelOfTeam(r) === c).length })).filter((o) => o.count > 0 || channels.includes(o.value));
  const applied = [
    ...channels.map((c) => ({ label: `Source: ${c}`, clear: hrefFor(BASE, p, { channel: channels.filter((x) => x !== c).join(',') || undefined, stuck: undefined }) })),
    ...ages.map((a) => ({ label: `Age group: ${a}`, clear: hrefFor(BASE, p, { age: ages.filter((x) => x !== a).join(',') || undefined }) })),
    coaches && { label: coaches === '1' ? 'Just the creator' : '2 or more coaches', clear: hrefFor(BASE, p, { coaches: undefined }) },
    stuck !== undefined && { label: `Stuck at “${TEAM_STEPS[stuck]}”`, clear: hrefFor(BASE, p, { stuck: undefined }) },
    p.q && { label: `Search “${p.q}”`, clear: hrefFor(BASE, p, { q: undefined }) },
  ].filter(Boolean) as { label: string; clear: string }[];

  return (
    <div className="flex flex-col gap-8 pb-16">
      <Heading title="Conversions" sub={`Visible to Brett only · ${counted.length} team${counted.length === 1 ? '' : 's'}${first ? ` since ${shortDay(first)}` : ''}${hidden && !includeInternal ? ` · ${hidden} internal left out` : ''}`}>
        <FilterPill label="Created" param="range" options={PRESETS.map(([value, label]) => ({ value, label }))} selected={[range]} display={PRESETS.find(([k]) => k === range)?.[1]} base={BASE} current={cur} single applyNow />
        <ExportButton href={hrefFor('/admin/conversions/csv', p, { view: 'teams' })} />
      </Heading>
      <ViewTabs active="teams" counts={tabs} />
      {missing ? (
        <MissingSql />
      ) : (
        <>
          <section aria-label="Filters" className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <FilterPill label="Source" param="channel" options={channelOptions} selected={channels} base={BASE} current={cur} />
              <FilterPill label="Age group" param="age" options={AGES.map((a) => ({ value: a, label: a, count: inRange.filter((r) => r.ageGroup === a).length }))} selected={ages} base={BASE} current={cur} />
              <FilterPill label="Coaches" param="coaches" options={[{ value: '1', label: 'Just the creator', count: inRange.filter((r) => r.coaches < 2).length }, { value: '2', label: '2 or more', count: inRange.filter((r) => r.coaches >= 2).length }]} selected={coaches ? [coaches] : []} display={coaches ? (coaches === '1' ? 'Just the creator' : '2 or more') : undefined} base={BASE} current={cur} single applyNow />
              <span className="ml-auto"><InternalSwitch on={!includeInternal} count={hidden} href={hrefFor(BASE, p, { internal: includeInternal ? undefined : '1' })} /></span>
            </div>
            <Applied items={applied} clearAll={applied.length > 1 ? hrefFor(BASE, { range: p.range, internal: p.internal }, {}) : undefined} />
          </section>

          <section aria-label="Summary" className="grid items-start gap-x-10 gap-y-8 lg:grid-cols-[minmax(0,300px)_minmax(0,1fr)]">
            <HeaderCard label="Teams created" total={view.length} recent={recent} funnel={funnel} overallOf="teams went from created to a second practice" />
            <TrendChart title="Teams created" noun="Teams created" days={days} from={from} to={to} mode={p.chart === 'weekly' ? 'weekly' : 'total'} p={p} base={BASE} />
          </section>

          <FunnelPips funnel={funnel} base={BASE} p={p} stuck={stuck} noun="teams" extra={{ label: 'Added a second coach', count: view.filter((r) => r.coaches >= 2).length, of: view.length }} />
          <p className="-mt-4 text-[13px] text-ink-200">{young} team{young === 1 ? ' is' : 's are'} under 7 days old and still getting started. Select a step to list those that got there and went no further.</p>

          <section aria-labelledby="teams-title" className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 id="teams-title" className="text-lg font-semibold">
                Teams <span className="font-mono text-sm font-normal text-ink-200">{rows.length} shown, {sort === 'created' ? 'newest first' : sort === 'practices' ? 'most practices first' : 'latest practice first'}</span>
              </h2>
              <form action={BASE} method="get" role="search" className="flex items-center gap-2">
                {(['range', 'channel', 'age', 'coaches', 'stuck', 'internal', 'sort', 'chart'] as const).map((k) => (p[k] ? <input key={k} type="hidden" name={k} value={p[k]} /> : null))}
                <label htmlFor="q" className="sr-only">Search by team, creator or code</label>
                <input id="q" name="q" type="search" defaultValue={p.q ?? ''} placeholder="Search team, creator or code" className="min-h-11 w-72 max-w-full rounded-lg border border-border-200 bg-surface-200 px-3 text-sm" />
              </form>
            </div>
            {rows.length === 0 ? (
              <p className="text-sm text-ink-200">{all.length ? <>No teams match. <Link href={hrefFor(BASE, { range: p.range }, {})} className="text-rink-100 hover:underline">Clear filters</Link></> : 'No teams yet. New teams appear here.'}</p>
            ) : (
              <>
                <ul className="flex flex-col md:hidden">
                  {rows.map((r, i) => (
                    <li key={`${r.headCode}-${i}`} className="flex flex-col gap-1.5 border-t border-border-100 py-4">
                      <span className="flex flex-wrap items-baseline justify-between gap-2">
                        <span className="font-semibold">{r.name}</span>
                        <span className="font-mono text-xs text-ink-200">{shortDay(r.createdOn)} · {ago(daysAgo(r.createdOn, today))}</span>
                      </span>
                      <span className="text-[13px] text-ink-200">{r.creatorName ?? r.headCode} · {r.ageGroup} · {r.skaters} skaters</span>
                      <Pips reached={teamStepReached(r)} label={TEAM_STAGE[teamStepReached(r)]} />
                    </li>
                  ))}
                </ul>
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full border-collapse text-sm">
                    <thead>
                      <tr className="text-left text-ink-200">
                        <th scope="col" className={th}>Team</th>
                        <SortHeader label="Created" k="created" current={sort} href={hrefFor(BASE, p, { sort: undefined })} />
                        <th scope="col" className={th}>Created by</th>
                        <th scope="col" className={th}>Age group</th>
                        <th scope="col" className={th}>Coaches</th>
                        <th scope="col" className={th}>Progress</th>
                        <SortHeader label="Practices" k="practices" current={sort} href={hrefFor(BASE, p, { sort: 'practices' })} align="right" />
                        <SortHeader label="Last practice" k="last" current={sort} href={hrefFor(BASE, p, { sort: 'last' })} align="right" />
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((r, i) => {
                        const at = teamStepReached(r);
                        const flags = teamFlags(r, all);
                        return (
                          <tr key={`${r.headCode}-${i}`}>
                            <td className={td}>
                              <span className="flex flex-col gap-1">
                                <span className="font-semibold text-rink-100">{r.name}</span>
                                {flags.length > 0 && <span className="flex flex-wrap gap-1">{flags.map((f) => <span key={f} className="rounded border border-border-200 px-1.5 py-0.5 text-xs">{f}</span>)}</span>}
                              </span>
                            </td>
                            <td className={td}><span className="font-mono">{shortDay(r.createdOn)}</span><br /><span className="text-[13px] text-ink-200">{ago(daysAgo(r.createdOn, today))}</span></td>
                            <td className={td}>
                              {r.headCode ? <Link href={`/admin/coaches/${r.headCode}`} className="font-medium text-rink-100 hover:underline">{r.creatorName ?? r.headCode}</Link> : '–'}
                              <br /><span className="font-mono text-xs text-ink-200">{r.headCode}</span>
                            </td>
                            <td className={td}>{r.ageGroup}<br /><span className="text-[13px] text-ink-200">{r.skaters} skaters</span></td>
                            <td className={td}>{r.coaches}<br /><span className={`text-[13px] ${r.coaches >= 2 ? 'text-good-100' : 'text-ink-200'}`}>{r.coaches >= 2 ? 'Second coach joined' : 'Just the creator'}</span></td>
                            <td className={td}><Pips reached={at} label={TEAM_STAGE[at]} /></td>
                            <td className={`${td} text-right font-mono`}>{r.practicesRun}</td>
                            <td className={`${td} text-right font-mono`}>{r.lastPracticeOn ? shortDay(r.lastPracticeOn) : <span className="font-body text-ink-200">Not yet</span>}</td>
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
