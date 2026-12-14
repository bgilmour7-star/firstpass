import { asRun } from '@/lib/plans/checkin';
import Link from 'next/link';
import { LinkButton } from '@/components/ui/button';
import { requireTeam } from '@/lib/auth';
import { getAppStore } from '@/lib/app/store';
import { progressState } from '@/lib/progress/load';
import { getProgressStore } from '@/lib/progress/store';
import { season } from '@/lib/progress/season';
import { statusLine, type Status } from '@/lib/progress/pace';
import { monthName } from '@/lib/progress/report';
import { ProgressTop } from '../tabs';
import { GoalsEditor } from '../goals-editor';
import { teamPractices } from '@/lib/app/read';
import { LevelTrend } from '@/components/level-bar';
import { Flag, ScaleHeader } from '@/components/progress/marks';
import { MinutesGrid } from '@/components/progress/minutes-grid';
import { monthlyMinutes } from '@/lib/progress/drill-minutes';
import { FOCUS_ATTRIBUTES } from '@/lib/drills/schema';

export const dynamic = 'force-dynamic';

const FULL = 3;

// Progress over the season (decision 0030, part D): every report this coach has scored, side by side.
export default async function SeasonPage({ searchParams }: { searchParams: Promise<{ edit?: string; skill?: string }> }) {
  const { edit, skill } = await searchParams;
  const { coach, team } = await requireTeam('/progress/season');
  const state = await progressState(team, coach.id);
  if (state.kind !== 'ready')
    return (
      <div className="mx-auto max-w-md pt-10 text-center">
        <h1 className="font-display text-2xl font-bold">Progress isn’t ready yet</h1>
        <Link href="/progress" className="text-sm text-rink-100">
          Back to progress
        </Link>
      </div>
    );
  const app = await getAppStore();
  const [goals, planned, drills, checkins] = await Promise.all([(await getProgressStore()).goals(team.id).catch(() => []), teamPractices(team.id).catch(() => []), app.libraryDrills().catch(() => []), app.teamCheckins(team.id).catch(() => [])]);
  const practices = asRun(planned, checkins);
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Vancouver' });
  const s = season(state.rounds, state.scores, coach.id, goals, practices, new Map(drills.map((d) => [d.id, d])), today, team.groups.filter((g) => !g.off).length || 3);
  const n = s.months.length;
  const groupCount = team.groups.filter((g) => !g.off).length || 3;
  const mins = monthlyMinutes(planned, checkins, new Map(drills.map((d) => [d.id, d])), { groupCount });
  // Up to eight months, September to April: from the first month with a report or a counted practice to this month, the latest eight.
  const startKey = [s.months[0]?.month.slice(0, 7), mins[0]?.month].filter(Boolean).sort()[0] ?? today.slice(0, 7);
  const monthKeys: string[] = [];
  for (let [y, m] = startKey.split('-').map(Number); `${y}-${String(m).padStart(2, '0')}` <= today.slice(0, 7); m === 12 ? ((y += 1), (m = 1)) : (m += 1)) monthKeys.push(`${y}-${String(m).padStart(2, '0')}`);
  const columns = monthKeys.slice(-8).map((k) => {
    const hit = mins.find((x) => x.month === k);
    const warn: Record<string, boolean> = {};
    for (const g of s.goals) {
      const p = g.points.find((x) => x.month.startsWith(k));
      if (p?.status === 'behind' || p?.status === 'short') warn[g.goal.attribute] = true;
    }
    return { key: k, label: monthName(`${k}-01`).slice(0, 3), values: hit && hit.drillMinutes > 0 ? (hit.bySkill as Record<string, number>) : null, warn };
  });
  // Where each goal stands now, for the summary line.
  const latest = s.goals.map((g) => [...g.points].reverse().find((p) => p.status)?.status ?? null);
  const count = (f: (st: Status) => boolean) => latest.filter((st): st is Status => st != null && f(st)).length;
  const tally = [
    { n: count((st) => st === 'behind' || st === 'short'), word: 'behind', cls: 'text-warn-text' },
    { n: count((st) => st === 'on-pace'), word: 'on pace', cls: 'text-ink-200' },
    { n: count((st) => st === 'ahead'), word: 'ahead', cls: 'text-good-text' },
    { n: count((st) => st === 'reached'), word: 'reached', cls: 'text-good-text' },
  ].filter((t) => t.n > 0);
  const endsBy = s.goals.map((g) => g.goal.byDate).sort().pop();
  const earlier = s.months.length > 1 ? `${s.months[0].label} to ${s.months[s.months.length - 2].label}` : null;
  const skippedAll = mins.reduce((c, m) => c + m.practices.reduce((x, p) => x + p.skipped.length, 0), 0);
  const cols = `minmax(110px,150px) repeat(${Math.max(n, 1)},minmax(44px,1fr))`;
  // Scoring switched from skaters to skill groups part way through: say so, since the two aren't strictly like for like.
  const switched = s.months.some((m) => m.method === 'skaters') ? s.months.find((m, i) => m.method === 'groups' && s.months.slice(0, i).some((p) => p.method === 'skaters')) : undefined;

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-10">
      <div className="flex flex-col gap-9">
        <header className="flex flex-col gap-3">
          <ProgressTop active="season" isHead={state.isHead} showGoals={state.rounds.length > 0} />
          <h2 className="font-display text-[22px] font-bold leading-tight">Season</h2>
          {n > 0 && (
            <p className="text-[13px] text-ink-200">
              {columns[0]?.label} to {columns[columns.length - 1]?.label} · {s.practices} {s.practices === 1 ? 'practice' : 'practices'} · {n} progress {n === 1 ? 'report' : 'reports'}
            </p>
          )}
          {n < FULL && (
            <p className="rounded-[10px] bg-surface-200 px-4 py-3 text-sm">
              <b className="font-semibold">Builds as you score: {n} of {FULL} months.</b> <span className="text-ink-200">Each month you score adds a dot here. Trends need a few months to say much.</span>
            </p>
          )}
        </header>

        {s.goals.length === 0 && state.isHead && (
          <div className="flex flex-col gap-3 rounded-2xl border-[1.5px] border-dashed border-border-200 p-4 sm:flex-row sm:items-center sm:gap-5 sm:p-5">
            <span className="flex flex-1 flex-col gap-1">
              <b className="text-[17px] font-semibold">No season goals yet.</b>
              <span className="text-sm text-ink-200">Set one for each skill you want to grow. Plans lean toward the ones that fall behind, and they show here month by month.</span>
            </span>
            <LinkButton href="/progress/season?edit=1" className="self-start sm:self-auto">
              Set season goals
            </LinkButton>
          </div>
        )}

        {n > 0 && (
          <section aria-labelledby="all" className="flex flex-col gap-3">
            {s.goals.length > 0 && (
              <div className="flex flex-col gap-1">
                <h3 id="all" className="text-[17px] font-semibold">
                  {s.goals.length} of {s.rows.length} skills have a goal
                </h3>
                <p className="flex flex-wrap gap-x-3 text-[13px]">
                  {tally.map((t) => (
                    <span key={t.word} className={t.cls}>
                      {t.n} {t.word}
                    </span>
                  ))}
                  {endsBy && <span className="text-ink-200">· season ends {new Date(`${endsBy}T12:00:00`).toLocaleDateString('en-CA', { month: 'short', day: 'numeric' })}</span>}
                </p>
              </div>
            )}
            {switched && (
              <p className="rounded-[10px] bg-surface-200 px-4 py-3 text-[13px]">
                <b className="font-semibold">Scoring changed in {monthName(switched.month)}.</b> <span className="text-ink-200">Before that coaches sorted skaters into levels; from then they rate skill groups. It’s the same 1 to 5 scale, but compare across the change with care.</span>
              </p>
            )}
            <div>
              <ScaleHeader />
              <ul className="flex flex-col">
                {s.rows.map((r) => {
                  const scored = r.scores.flatMap((x, i) => (x == null ? [] : [{ x, i }]));
                  const last = scored[scored.length - 1];
                  const sg = s.goals.find((g) => g.goal.attribute === r.attribute);
                  const st = sg ? ([...sg.points].reverse().find((p) => p.status)?.status ?? null) : null;
                  const behind = st === 'behind' || st === 'short';
                  const goal = sg && scored.length > 0 ? { target: sg.target, expected: sg.points.length ? sg.points[sg.points.length - 1].expected : null } : null;
                  return (
                    <li key={r.attribute} className={`grid grid-cols-[minmax(0,1fr)_72px] gap-x-4 gap-y-2 border-t border-border-100 py-4 sm:grid-cols-[150px_minmax(0,1fr)_72px] sm:items-center ${behind ? 'rounded-xl border-transparent bg-surface-200 px-3 sm:-mx-3' : ''}`}>
                      <span className="font-display text-base font-bold">{r.attribute}</span>
                      <span className="order-3 col-span-2 flex min-w-0 flex-col gap-1.5 sm:order-none sm:col-span-1">
                        {scored.length > 0 ? <LevelTrend goal={goal} scores={r.scores} label={`${r.attribute} by month: ${scored.map((p) => `${s.months[p.i].label} ${p.x.toFixed(1)}`).join(', ')}${sg ? `. Season goal ${sg.target.toFixed(1)}` : ''}`} /> : <span className="text-sm text-ink-200">Not scored</span>}
                        {sg && last && (
                          <span className="flex flex-wrap items-baseline justify-between gap-x-3 text-[13px]">
                            <span className={behind ? 'text-warn-text' : st === 'on-pace' ? 'text-ink-200' : 'text-good-text'}>{statusLine(st, last.x, sg.target)}</span>
                            <span className="font-mono text-ink-200">goal {sg.target.toFixed(1)}</span>
                          </span>
                        )}
                      </span>
                      <span className="text-right font-mono text-2xl">{last ? last.x.toFixed(1) : '–'}</span>
                    </li>
                  );
                })}
              </ul>
            </div>
            <p className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-ink-200">
              {s.goals.length > 0 && (
                <>
                  <span className="inline-flex items-center gap-1.5">
                    <Flag /> Season goal
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span aria-hidden="true" className="h-3.5 w-[3px] rounded-sm bg-ink-100" /> Where the goal needs it now
                  </span>
                </>
              )}
              {earlier && (
                <span className="inline-flex items-center gap-1.5">
                  <span aria-hidden="true" className="size-2.5 rounded-full border-2 border-rink-100 bg-surface-100" /> Earlier months, {earlier}
                </span>
              )}
            </p>
          </section>
        )}

        {columns.some((c) => c.values) && (
          <section aria-labelledby="fw" className="flex flex-col gap-3">
            <div>
              <h2 id="fw" className="font-display text-[22px] font-bold">
                What practices worked on
              </h2>
              <p className="text-[13px] text-ink-200">From the drills, by minutes, each month. Tap a month to open its practices, or a skill to see only that skill.</p>
            </div>
            <MinutesGrid hrefBase="/progress/practices" rows={[...FOCUS_ATTRIBUTES]} columns={columns} caption="Drill minutes by skill and month. Scroll sideways for earlier months." />
            <p className="text-xs text-ink-200">
              Drill minutes each month, not practice time, all bars on the same scale.{skippedAll > 0 && ' Drills skipped at check-in are left out.'} Orange: behind goal pace that month. A dash means no practice counted that month.
            </p>
          </section>
        )}

        {s.gaps.some((g) => g.gap != null) && (
          <section aria-labelledby="ag" className="flex flex-col gap-2">
            <Heading id="ag" title="How closely the coaches agreed" note="Biggest gap between coaches, any skill" />
            <div className="overflow-x-auto">
              <div className="grid min-w-[480px]" style={{ gridTemplateColumns: cols }}>
                <span className="py-2.5 text-sm">Biggest gap</span>
                {s.gaps.map((g, i) => (
                  <span key={i} className={`py-2.5 text-center font-mono text-sm ${g.gap != null && g.gap >= 1 ? 'text-warn-text' : ''}`} title={g.on.join(', ')}>
                    {g.gap?.toFixed(1) ?? '–'}
                  </span>
                ))}
              </div>
            </div>
            <p className="text-[13px] text-ink-200">
              {(() => {
                const on = [...new Set(s.gaps.flatMap((g) => (g.gap != null && g.gap >= 1 ? g.on : [])))];
                return on.length ? `A level or more apart on ${on.join(' and ').toLowerCase()} in some months. Worth talking through the levels together.` : 'Your coaches score within a level of each other. – means only one coach scored that month.';
              })()}
            </p>
          </section>
        )}
      </div>
      {edit === '1' && <GoalsEditor team={team} state={state} coachId={coach.id} skill={skill} />}
    </div>
  );
}

function Heading({ id, title, note }: { id: string; title: string; note: string }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-border-100 pb-2">
      <h2 id={id} className="font-display text-[22px] font-bold">
        {title}
      </h2>
      <span className="text-[13px] text-ink-200">{note}</span>
    </div>
  );
}
