import Link from 'next/link';
import { requireAnalytics } from '@/lib/auth';
import { getConversionsStore } from '@/lib/conversions/store';
import { TEAM_STEPS, change, dailyCounts, filterTeams, teamFunnel, teamStepReached, type TeamRow } from '@/lib/conversions/summary';
import { OPEN, cleanParams, hrefFor, periodOf, stuckOf, type Raw } from '@/lib/conversions/params';
import { vanDay } from '@/lib/site/summary';
import { Applied, Download, FunnelList, Heading, MissingSql, Period, Summary, Wrap, Yes, chip, shortDay, td, th } from '../parts';

export const dynamic = 'force-dynamic';

// Admin → Conversions → Teams (decision 0066): each team made, whether it planned and ran a practice. Brett only.
const BASE = '/admin/conversions/teams';

export default async function TeamsPage({ searchParams }: { searchParams: Promise<Raw> }) {
  await requireAnalytics(BASE);
  const p = cleanParams(await searchParams);
  const { range, from, to } = periodOf(p);
  const stuck = stuckOf(p, TEAM_STEPS.length);
  const includeInternal = p.internal === '1';

  let all: TeamRow[] = [];
  let missing = false;
  try {
    all = await (await getConversionsStore()).teams();
  } catch (e) {
    if (e instanceof Error && e.message === 'conversions-migration-missing') missing = true;
    else throw e;
  }

  const inRange = filterTeams(all, { from, to, internal: includeInternal });
  const funnel = teamFunnel(inRange);
  const rows = filterTeams(all, { from, to, internal: includeInternal, ageGroup: p.age, stuck });
  const days = dailyCounts(inRange.map((r) => r.createdOn), from, to);
  const prevTo = vanDay(new Date(Date.parse(`${from}T12:00:00Z`) - 86_400_000));
  const prevFrom = vanDay(new Date(Date.parse(`${from}T12:00:00Z`) - days.length * 86_400_000));
  const prev = prevFrom >= OPEN ? filterTeams(all, { from: prevFrom, to: prevTo, internal: includeInternal }).length : 0;
  const ages = [...new Set(inRange.map((r) => r.ageGroup))].sort().map((a) => ({ a, n: inRange.filter((r) => r.ageGroup === a).length }));
  const applied = [
    p.age && { label: p.age, clear: hrefFor(BASE, p, { age: undefined }) },
    stuck !== undefined && { label: `Stuck at “${TEAM_STEPS[stuck]}”`, clear: hrefFor(BASE, p, { stuck: undefined }) },
  ].filter(Boolean) as { label: string; clear: string }[];

  return (
    <div className="flex flex-col gap-8 pb-16">
      <Heading title="Conversions" from={from} to={to} internal={includeInternal} />
      {missing ? (
        <MissingSql />
      ) : (
        <>
          <Period base={BASE} p={p} range={range} internal={includeInternal} />
          <Summary funnel={funnel} noun="teams ran a practice" made="Teams made" delta={change(inRange.length, prev)} days={days} from={from} to={to} />
          <FunnelList funnel={funnel} base={BASE} p={p} stuck={stuck} noun="teams" />
          {ages.length > 1 && (
            <section aria-label="Filters" className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {ages.map(({ a, n }) => (
                  <Link key={a} href={hrefFor(BASE, p, { age: p.age === a ? undefined : a })} aria-current={p.age === a ? 'true' : undefined} className={chip(p.age === a)}>
                    {a} <span className="font-mono text-xs">{n}</span>
                  </Link>
                ))}
              </div>
              <Applied items={applied} />
            </section>
          )}
          <section aria-labelledby="teams-title" className="flex flex-col gap-2">
            <div className="flex items-baseline justify-between gap-3">
              <h2 id="teams-title" className="text-lg font-semibold">
                Teams <span className="font-mono text-sm font-normal text-ink-200">{rows.length}</span>
              </h2>
              <Download href={hrefFor('/admin/conversions/csv', p, { view: 'teams' })} />
            </div>
            {rows.length === 0 ? (
              <p className="text-sm text-ink-200">No teams match. {applied.length ? 'Remove a filter above.' : 'New teams appear here.'}</p>
            ) : (
              <>
                <ul className="flex flex-col md:hidden">
                  {rows.map((r, i) => (
                    <li key={i} className="border-t border-border-100">
                      <Wrap link={r.headCode ? `/admin/coaches/${r.headCode}` : null} card>
                        <span className="font-semibold text-rink-100">
                          {r.ageGroup} <span className="font-mono text-xs font-normal text-ink-200">{shortDay(r.createdOn)}{r.internal ? ' · internal' : ''}</span>
                        </span>
                        <span className="text-[13px] text-ink-200">{TEAM_STEPS[teamStepReached(r)]} · {r.coaches} {r.coaches === 1 ? 'coach' : 'coaches'}</span>
                        <span className="font-mono text-xs text-ink-200">{[r.headCode, r.firstPracticeOn && `Ran ${shortDay(r.firstPracticeOn)}`].filter(Boolean).join(' · ')}</span>
                      </Wrap>
                    </li>
                  ))}
                </ul>
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full border-collapse text-sm">
                    <thead>
                      <tr className="text-left text-ink-200">
                        {['Made', 'Age group', 'Head coach', 'Coaches', 'Planned', 'Ran a practice', 'Practices run'].map((h) => (
                          <th key={h} scope="col" className={th}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((r, i) => (
                        <tr key={i}>
                          <td className={`${td} font-mono`}>{shortDay(r.createdOn)}{r.internal && <span className="ml-2 font-body text-xs text-ink-200">internal</span>}</td>
                          <td className={td}>{r.ageGroup}</td>
                          <td className={`${td} font-mono`}>{r.headCode ? <Link href={`/admin/coaches/${r.headCode}`} className="text-rink-100 hover:underline">{r.headCode}</Link> : '–'}</td>
                          <td className={`${td} font-mono`}>{r.coaches}</td>
                          <td className={td}><Yes on={r.planned} /></td>
                          <td className={`${td} font-mono`}>{r.firstPracticeOn ? shortDay(r.firstPracticeOn) : <span className="text-ink-200">–</span>}</td>
                          <td className={`${td} font-mono`}>{r.practicesRun}</td>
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
