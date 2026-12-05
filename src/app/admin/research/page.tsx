import Link from 'next/link';
import { requireAnalytics } from '@/lib/auth';
import { CALL_TIMES, labelOf } from '@/lib/discovery/schema';
import { describe, displayName, surveySummary, type Count } from '@/lib/discovery/summary';
import { listOf } from '@/lib/conversions/params';
import { vanDay } from '@/lib/site/summary';
import { answerDays, answersFunnel } from '@/lib/discovery/research';
import { recentVsBefore } from '@/lib/conversions/summary';
import { Applied, ExportButton, FunnelPips, HeaderCard, InternalSwitch, TrendChart } from '../conversions/parts';
import { FilterPill } from '../conversions/filters';
import { ResearchTabs } from './tabs';
import { ResponseActions, Themes } from './controls';
import { MigrationMissing, loadDiscovery, shortDay } from './load';

export const dynamic = 'force-dynamic';

// Admin → Research (decision 0027; canvas A1). Brett only: the answers carry emails and phone numbers.

type Q = { who?: string; age?: string; theme?: string; call?: string; hard?: string; chart?: string };
const BASE = '/admin/research';
const WHO = [['waitlist', 'Sign-up survey'], ['using', 'After first practice'], ['older', 'U11+']] as const;

export default async function SurveyPage({ searchParams }: { searchParams: Promise<{ [K in keyof Q]?: string | string[] }> }) {
  await requireAnalytics(BASE);
  const raw = await searchParams;
  const one = (v?: string | string[]) => (Array.isArray(v) ? v[0] : v)?.slice(0, 120);
  const q: Q = { who: one(raw.who), age: one(raw.age), theme: one(raw.theme), call: one(raw.call), hard: one(raw.hard), chart: one(raw.chart) };
  const d = await loadDiscovery();
  const { people, responses, notes, themes, missing } = d;
  const s = surveySummary(responses, people, notes);
  const byId = new Map(people.map((p) => [p.id, p]));
  const who = listOf(q.who), ages = listOf(q.age), themesOn = listOf(q.theme);
  const audienceOf = (r: (typeof responses)[number]) => (r.audience === 'older' || r.ageGroups.some((a) => /^U1[1-9]|U11\+|U15\+/.test(a)) ? 'older' : r.audience === 'coach' ? 'using' : 'waitlist');
  const call = q.call === 'want' || q.call === 'card' ? q.call : undefined;
  // Hardest part first: answers with one come before those without, newest first within each.
  const shown = responses
    .filter((r) => (!who.length || who.includes(audienceOf(r))) && (!ages.length || r.ageGroups.some((a) => ages.includes(a))) && (!themesOn.length || themesOn.some((t) => r.themes.includes(t))) && (!call || (call === 'want' ? r.wantsCall : r.giftCard === 'owed')) && (q.hard !== '1' || Boolean(r.hardestPart)))
    .sort((a, b) => Number(Boolean(b.hardestPart)) - Number(Boolean(a.hardestPart)) || b.createdAt.localeCompare(a.createdAt));
  const funnel = answersFunnel(people, responses);
  const today = vanDay(new Date());
  const from = vanDay(new Date(Date.now() - 59 * 86_400_000));
  const days = answerDays(responses, from, today);
  const recent = recentVsBefore(responses.map((r) => vanDay(r.createdAt)), today);
  const since = responses.length ? shortDay(responses[responses.length - 1].createdAt) : null;
  const cur = Object.fromEntries(Object.entries(q).filter(([, v]) => v)) as Record<string, string>;
  const href = (patch: Partial<Q>) => {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries({ ...q, ...patch })) if (v) qs.set(k, v);
    return `${BASE}${qs.toString() ? `?${qs}` : ''}`;
  };
  const applied = [
    ...who.map((w) => ({ label: `Who: ${WHO.find(([k]) => k === w)?.[1] ?? w}`, clear: href({ who: who.filter((x) => x !== w).join(',') || undefined }) })),
    ...ages.map((a) => ({ label: `Age group: ${a}`, clear: href({ age: ages.filter((x) => x !== a).join(',') || undefined }) })),
    ...themesOn.map((t) => ({ label: `Theme: ${t}`, clear: href({ theme: themesOn.filter((x) => x !== t).join(',') || undefined }) })),
    call && { label: call === 'want' ? 'Wants a call' : 'Card to send', clear: href({ call: undefined }) },
    q.hard === '1' && { label: 'Has a hardest part', clear: href({ hard: undefined }) },
  ].filter(Boolean) as { label: string; clear: string }[];
  const withHard = responses.filter((r) => r.hardestPart).length;

  return (
    <div className="flex flex-col gap-8 pb-16">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-[30px] font-bold leading-[1.1]">Research</h1>
          <p className="text-sm text-ink-200">Visible to Brett only{since ? ` · Answers since ${since}` : ''}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/s/preview/waitlist" target="_blank" className="inline-flex min-h-11 items-center rounded-full border border-border-200 px-5 text-sm font-medium hover:bg-surface-200">See the survey</Link>
          <ExportButton href="/admin/research/csv" />
        </div>
      </div>
      <ResearchTabs active="answers" d={d} themes={s.themes.length} />
      {missing && <MigrationMissing />}

      <section aria-label="Filters" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <FilterPill label="Who" param="who" options={WHO.map(([value, label]) => ({ value, label, count: responses.filter((r) => audienceOf(r) === value).length }))} selected={who} base={BASE} current={cur} />
          <FilterPill label="Age group" param="age" options={['U5', 'U7', 'U9', 'U11'].map((a) => ({ value: a, label: a, count: responses.filter((r) => r.ageGroups.includes(a)).length }))} selected={ages} base={BASE} current={cur} />
          <FilterPill label="Theme" param="theme" options={s.themes.map((t) => ({ value: t.label, label: t.label, count: t.n }))} selected={themesOn} base={BASE} current={cur} />
          <FilterPill label="Call" param="call" options={[{ value: 'want', label: 'Wants a call', count: s.wantCall }, { value: 'card', label: 'Card to send', count: s.cardsToSend }]} selected={call ? [call] : []} display={call ? (call === 'want' ? 'Wants a call' : 'Card to send') : undefined} base={BASE} current={cur} single applyNow />
          <span className="ml-auto"><InternalSwitch on={q.hard === '1'} count={withHard} href={href({ hard: q.hard === '1' ? undefined : '1' })} label="Has a hardest part" /></span>
        </div>
        <Applied items={applied} clearAll={applied.length > 1 ? BASE : undefined} />
      </section>

      <section aria-label="Summary" className="grid items-start gap-x-10 gap-y-8 lg:grid-cols-[minmax(0,300px)_minmax(0,1fr)]">
        <HeaderCard label="Answers" total={responses.length} recent={recent} funnel={funnel} overallOf="people asked had a call" />
        <TrendChart title="Answers" noun="Answers" days={days} from={from} to={today} mode={q.chart === 'weekly' ? 'weekly' : 'total'} p={{ chart: q.chart }} base={BASE} />
      </section>

      <FunnelPips funnel={funnel} base={BASE} p={{}} noun="people asked" />
      <p className="-mt-4 text-[13px] text-ink-200">Small numbers: read the counts, not just the percentages.</p>

      <section aria-labelledby="answers-title" className="flex flex-col gap-2">
        <h2 id="answers-title" className="text-lg font-semibold">
          Answers <span className="font-mono text-sm font-normal text-ink-200">{shown.length} shown, hardest part first</span>
        </h2>
        {shown.length === 0 ? (
          <p className="text-sm text-ink-200">{responses.length ? 'No answers match these filters.' : 'No answers yet. The welcome email asks everyone who signs up; coaches who haven’t answered are asked 2 days after their first practice.'}</p>
        ) : (
          <ol className="flex flex-col">
            {shown.map((r) => {
              const p = byId.get(r.personId);
              return (
                <li key={r.id} className="grid gap-4 border-t border-border-100 py-[18px] md:grid-cols-[minmax(0,1fr)_220px] md:gap-6">
                  <div className="flex min-w-0 flex-col gap-2">
                    <span className="text-[13px] text-ink-200">
                      <span className="font-mono">{shortDay(r.createdAt)}</span> ·{' '}
                      {p ? (
                        <Link href={`/admin/coaches/${p.code}`} className="text-rink-100 hover:underline">
                          {displayName(p)}
                        </Link>
                      ) : (
                        'Unknown'
                      )}
                      {describe(r) ? ` · ${describe(r)}` : ''}
                      {r.audience === 'coach' ? ' · Using Firstpass' : ''}
                    </span>
                    {r.hardestPart ? <p className="text-[15px] leading-[23px]">“{r.hardestPart}”</p> : <p className="text-[15px] text-ink-200">Skipped the hardest part.</p>}
                    {(r.wantsHelp || r.extra.missing) && (
                      <p className="text-sm leading-[21px] text-ink-200">
                        {r.audience === 'coach' ? 'Missing: ' : 'Would help: '}“{r.extra.missing ?? r.wantsHelp}”
                      </p>
                    )}
                    {r.readOnly ? <span className="text-[13px] text-ink-200">From the U11+ screen in Create a team</span> : <Themes kind="response" id={r.id} themes={r.themes} known={themes} />}
                  </div>
                  <div className="flex flex-col items-start gap-2.5 text-sm">
                    <span>
                      <b className="font-semibold">{r.wantsCall ? 'Wants a call' : 'Not right now'}</b>
                      {r.wantsCall && (
                        <>
                          <br />
                          <span className="text-[13px] text-ink-200">
                            {[r.callTimes.map((t) => labelOf(CALL_TIMES, t)).filter(Boolean).join(', ') || 'Any time', r.phone ?? 'email'].join(' · ')}
                          </span>
                        </>
                      )}
                    </span>
                    {!r.readOnly && <ResponseActions id={r.id} wantsCall={r.wantsCall} callStatus={r.callStatus} giftCard={r.giftCard} />}
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      <section aria-label="Breakdowns" className="grid gap-x-10 gap-y-6 border-t border-border-100 pt-6 sm:grid-cols-2 lg:grid-cols-4">
        <Counts title="How they planned their last practice" rows={s.plannedHow} />
        {s.changedPlan.length > 0 && <Counts title="Coaches: how much of the plan they changed" rows={s.changedPlan} />}
        {s.plannedWhen.length > 0 && <Counts title="When they planned it" rows={s.plannedWhen} />}
        {s.who.length > 0 && <Counts title="Who answered" rows={s.who} />}
      </section>
    </div>
  );
}

function Counts({ title, rows }: { title: string; rows: Count[] }) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="font-body text-sm font-semibold">{title}</h2>
      <ul className="flex flex-col gap-1.5 text-sm">
        {rows.map((r) => (
          <li key={r.label} className="grid grid-cols-[28px_1fr] gap-2">
            <b className="font-mono font-medium">{r.n}</b>
            <span>{r.label}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
