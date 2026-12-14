import { asRun } from '@/lib/plans/checkin';
import Link from 'next/link';
import { LinkButton } from '@/components/ui/button';
import { requireTeam } from '@/lib/auth';
import { getAppStore } from '@/lib/app/store';
import { progressState } from '@/lib/progress/load';
import { getProgressStore } from '@/lib/progress/store';
import { season, type SeasonGoal } from '@/lib/progress/season';
import { monthName } from '@/lib/progress/report';
import { ProgressTop } from '../tabs';
import { GoalsEditor } from '../goals-editor';
import { teamPractices } from '@/lib/app/read';
import { LevelLegend, LevelTrend } from '@/components/level-bar';
import { Marks, MarksLegend } from '@/components/progress/marks';
import { MinutesGrid } from '@/components/progress/minutes-grid';
import { monthlyMinutes } from '@/lib/progress/drill-minutes';
import { FOCUS_ATTRIBUTES } from '@/lib/drills/schema';

export const dynamic = 'force-dynamic';

const FULL = 3;
const shortDate = (iso: string) => new Date(iso).toLocaleDateString('en-CA', { month: 'short', day: 'numeric', timeZone: 'America/Vancouver' });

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
    return { key: k, label: monthName(`${k}-01`).slice(0, 3), values: hit && hit.drillMinutes > 0 ? (hit.bySkill as Record<string, number>) : null };
  });
  const skippedAll = mins.reduce((c, m) => c + m.practices.reduce((x, p) => x + p.skipped.length, 0), 0);
  const cols = `minmax(110px,150px) repeat(${Math.max(n, 1)},minmax(44px,1fr))`;
  // Scoring switched from skaters to skill groups part way through: say so, since the two aren't strictly like for like.
  const switched = s.months.some((m) => m.method === 'skaters') ? s.months.find((m, i) => m.method === 'groups' && s.months.slice(0, i).some((p) => p.method === 'skaters')) : undefined;
  const link = (m: string) => (m === state.current?.month ? '/progress' : `/progress?month=${m}`);

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-8 lg:flex-row">
      <div className="flex min-w-0 flex-1 flex-col gap-9">
        <header className="flex flex-col gap-3">
          <ProgressTop active="season" isHead={state.isHead} showGoals={state.rounds.length > 0} />
          {n > 0 && (
            <p className="font-mono text-[13px] text-ink-200">
              {shortDate(s.months[0].opened)} – today · {s.practices} {s.practices === 1 ? 'practice' : 'practices'} · {n} progress {n === 1 ? 'report' : 'reports'}
            </p>
          )}
          <h2 className="font-display text-[22px] font-bold leading-tight">Progress over the season</h2>
          {n < FULL && (
            <p className="rounded-[10px] bg-surface-200 px-4 py-3 text-sm">
              <b className="font-semibold">Builds as you score: {n} of {FULL} months.</b> <span className="text-ink-200">Each month you score adds a column here. Lines need a few months to say much.</span>
            </p>
          )}
        </header>

        {s.goals.length === 0 && state.isHead && (
          <div className="flex flex-col gap-3 rounded-2xl border-[1.5px] border-dashed border-border-200 p-4 sm:flex-row sm:items-center sm:gap-5 sm:p-5">
            <span className="flex flex-1 flex-col gap-1">
              <b className="text-[17px] font-semibold">No season goals yet.</b>
              <span className="text-sm text-ink-200">Set one for each skill you want to grow. Plans lean toward the ones that fall behind, and they chart here month by month.</span>
            </span>
            <LinkButton href="/progress/season?edit=1" className="self-start sm:self-auto">
              Set season goals
            </LinkButton>
          </div>
        )}

        {s.goals.length > 0 && (
          <section aria-labelledby="gl" className="flex flex-col gap-4">
            <Heading id="gl" title="Goals, month by month" note="Solid: progress score · dashed: the pace to the goal" />
            <div className="grid gap-6 xl:grid-cols-2">
              {s.goals.map((g) => (
                <GoalChart key={g.goal.id} g={g} />
              ))}
            </div>
            <p className="max-w-3xl text-[13px] text-ink-200">Kids improve with any ice time, so this shows what happened alongside the plans, not proof they caused it.</p>
          </section>
        )}

        {n > 0 && (
          <section aria-labelledby="all" className="flex flex-col gap-4">
            <Heading id="all" title="Progress scores, every month" note="One dot a month, the latest filled" />
            <nav aria-label="Open a month’s report" className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-[13px] text-ink-200">Open a report</span>
              {s.months.map((m) => (
                <LinkButton key={m.roundId} href={link(m.month)} kind="secondary" size="compact">
                  {m.label}
                </LinkButton>
              ))}
            </nav>
            {switched && (
              <p className="rounded-[10px] bg-surface-200 px-4 py-3 text-[13px]">
                <b className="font-semibold">Scoring changed in {monthName(switched.month)}.</b> <span className="text-ink-200">Before that coaches sorted skaters into levels; from then they rate skill groups. It’s the same 1 to 5 scale, but compare across the change with care.</span>
              </p>
            )}
            <div>
              <LevelLegend>Level 1 to 5</LevelLegend>
              <div className="pb-1"><MarksLegend goals={s.goals.length > 0} /></div>
              <ul className="flex flex-col">
                {s.rows.map((r) => {
                  const scored = r.scores.flatMap((x, i) => (x == null ? [] : [{ x, i }]));
                  const first = scored[0];
                  const last = scored[scored.length - 1];
                  const sg = s.goals.find((g) => g.goal.attribute === r.attribute);
                  return (
                    <li key={r.attribute} className="grid grid-cols-[minmax(0,1fr)_88px] gap-x-4 gap-y-2 border-t border-border-100 py-4 sm:grid-cols-[160px_minmax(0,1fr)_88px] sm:items-center">
                      <span className="font-display text-base font-bold">
                        {r.attribute}
                        {r.goal && <span className="ml-1.5 rounded border border-border-100 px-1.5 py-px font-body text-[11px] font-normal text-ink-200">Goal</span>}
                      </span>
                      <span className="order-3 col-span-2 sm:order-none sm:col-span-1">
                        {scored.length > 0 ? <LevelTrend scores={r.scores} label={`${r.attribute} by month: ${scored.map((p) => `${s.months[p.i].label} ${p.x.toFixed(1)}`).join(', ')}${sg ? `. Season goal ${sg.target.toFixed(1)}` : ''}`} /> : <span className="text-sm text-ink-200">Not scored</span>}
                        {sg && scored.length > 0 && <Marks goal={{ target: sg.target, expected: sg.points.length ? sg.points[sg.points.length - 1].expected : null }} />}
                        {scored.length > 0 && (
                          <span className="mt-1.5 block font-mono text-[13px] text-ink-200">
                            {first.i === last.i ? `${s.months[first.i].label} ${first.x.toFixed(1)}` : `${s.months[first.i].label} ${first.x.toFixed(1)} → ${s.months[last.i].label} ${last.x.toFixed(1)}`}
                          </span>
                        )}
                      </span>
                      <span className="flex flex-wrap items-baseline justify-end gap-x-2">
                        <b className="font-mono text-2xl font-medium">{last ? last.x.toFixed(1) : '–'}</b>
                        {r.change != null && <span className={`font-mono text-xs ${r.change > 0 ? 'text-good-text' : r.change < 0 ? 'text-warn-text' : 'text-ink-200'}`}>{r.change > 0 ? `+${r.change.toFixed(1)}` : r.change < 0 ? r.change.toFixed(1) : 'same'}</span>}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
            <p className="text-xs text-ink-200">The score on the right is the latest month, and the change since the first.</p>
          </section>
        )}

        {columns.some((c) => c.values) && (
          <section aria-labelledby="fw" className="flex flex-col gap-2">
            <Heading id="fw" title="What practices worked on" note="Drill minutes by skill, each month" />
            <MinutesGrid hrefBase="/progress/practices" rows={[...FOCUS_ATTRIBUTES]} columns={columns} caption="Drill minutes by skill and month. Scroll sideways for earlier months." />
            <p className="text-xs text-ink-200">
              Drill minutes, not practice time: a drill counts in full for every skill group it works on, so a month’s skills add up to more than its time on the ice. Darker is more minutes; tap a cell to see the practices. — means no practice counted that month.
              {skippedAll > 0 && ` Drills skipped at check-in are left out.`}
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

      <aside id="reports" aria-label="Progress reports" className="flex flex-col rounded-[14px] bg-surface-200 p-6 text-sm lg:w-[320px] lg:shrink-0 lg:self-start">
        <div className="flex flex-col gap-1.5 border-b border-border-100 pb-4">
          <h2 className="text-sm font-semibold">All progress reports</h2>
          <p className="text-[13px] text-ink-200">Each one shows the scores as they were given that month.</p>
        </div>
        {s.months.length === 0 && <p className="py-4 text-[13px] text-ink-200">Reports show here once you’ve scored a month.</p>}
        {[...s.months].reverse().map((m) => {
          const i = s.months.indexOf(m);
          const note = s.notes[i];
          const warn = /behind|short/.test(note);
          const good = /reached/.test(note);
          return (
            <Link key={m.roundId} href={link(m.month)} className="flex min-h-11 justify-between gap-2 border-b border-border-100 py-3.5 hover:bg-surface-300">
              <span className="flex flex-col gap-0.5">
                <span className="font-medium">{monthName(m.month)}</span>
                <span className="text-xs text-ink-200">
                  {shortDate(m.opened)} · {m.coaches} {m.coaches === 1 ? 'coach' : 'coaches'}
                </span>
              </span>
              <span className={`text-right text-[13px] ${warn ? 'text-warn-text' : good ? 'text-good-text' : 'text-ink-200'}`}>{note}</span>
            </Link>
          );
        })}
      </aside>
      {edit === '1' && <GoalsEditor team={team} state={state} coachId={coach.id} skill={skill} />}
    </div>
  );
}

function Heading({ id, title, note, action }: { id: string; title: string; note: string; action?: { href: string; label: string } }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-border-100 pb-2">
      <h2 id={id} className="font-display text-[22px] font-bold">
        {title}
      </h2>
      <span className="flex items-baseline gap-4 text-[13px] text-ink-200">
        {note}
        {action && (
          <LinkButton href={action.href} kind="secondary">
            {action.label}
          </LinkButton>
        )}
      </span>
    </div>
  );
}

function GoalChart({ g }: { g: SeasonGoal }) {
  const W = 380, H = 210, L = 22, R = 372;
  const y = (v: number) => 190 - (v - 1) * 45;
  const pts = g.points;
  const step = pts.length > 1 ? (R - 26 - (L + 20)) / (pts.length - 1) : 0;
  const x = (i: number) => L + 20 + i * step;
  const scored = pts.map((p, i) => ({ ...p, i })).filter((p) => p.score != null);
  const first = pts[0];
  const last = scored[scored.length - 1];
  const behind = pts.map((p, i) => ({ p, i })).filter(({ p }) => p.status === 'behind');
  const label = `${g.goal.attribute} by month: ${scored.map((p) => `${p.label} ${p.score!.toFixed(1)}`).join(', ')}. Goal ${g.target.toFixed(1)}.${behind.length ? ` Behind the month’s target in ${behind.map(({ p }) => p.label).join(', ')}.` : ''}`;
  return (
    <div className="flex flex-col gap-2.5 rounded-[12px] border border-border-100 p-5">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-display text-xl font-bold">{g.goal.attribute}</h3>
        {g.status && <span className={`text-[13px] font-medium ${g.warn ? 'text-warn-text' : 'text-good-text'}`}>{g.status}</span>}
      </div>
      <p>
        <span className="font-mono text-2xl">
          {first ? first.score?.toFixed(1) : '–'} → {last?.score?.toFixed(1) ?? '–'}
        </span>{' '}
        <span className="text-[13px] text-ink-200">· goal {g.target.toFixed(1)} by {new Date(`${g.goal.byDate}T12:00:00`).toLocaleDateString('en-CA', { month: 'short', day: 'numeric' })}</span>
      </p>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={label}>
        <g fontFamily="var(--font-mono)" fontSize="11" fill="var(--ink-200)">
          {[1, 2, 3, 4, 5].map((v) => (
            <text key={v} x="4" y={y(v) + 4}>
              {v}
            </text>
          ))}
        </g>
        <g stroke="var(--border-100)" strokeWidth="1">
          {[1, 2, 3, 4, 5].map((v) => (
            <line key={v} x1={L} y1={y(v)} x2={R} y2={y(v)} />
          ))}
        </g>
        <line x1={L} y1={y(g.target)} x2={R} y2={y(g.target)} stroke="var(--rink-200)" strokeWidth="1" strokeDasharray="2 4" />
        <text x={R + 2} y={y(g.target) - 4} fontSize="11" fill="var(--rink-200)" textAnchor="end">
          goal
        </text>
        {pts.length > 1 && <polyline points={pts.map((p, i) => `${x(i)},${y(p.expected)}`).join(' ')} fill="none" stroke="var(--border-200)" strokeWidth="2" strokeDasharray="6 5" />}
        {scored.length > 1 && <polyline points={scored.map((p) => `${x(p.i)},${y(p.score!)}`).join(' ')} fill="none" stroke="var(--rink-100)" strokeWidth="3" strokeLinejoin="round" />}
        {scored.map((p) => (
          <circle key={p.month} cx={x(p.i)} cy={y(p.score!)} r="5" fill={p.status === 'behind' || p.status === 'short' ? 'var(--whistle-100)' : 'var(--rink-100)'} />
        ))}
        <g fontFamily="var(--font-mono)" fontSize="11" fill="var(--ink-200)" textAnchor="middle">
          {pts.map((p, i) => (
            <text key={p.month} x={x(i)} y="206">
              {p.label}
            </text>
          ))}
        </g>
        {behind.slice(0, 1).map(({ p, i }) => (
          <text key={p.month} x={x(i)} y={Math.min(186, y(p.score ?? 1) + 22)} fontSize="11" fill="var(--warn-text)" textAnchor="middle">
            behind {monthName(p.month)}’s target
          </text>
        ))}
      </svg>
      {g.ice.some((v) => v != null) && (
        <p className="text-[13px] text-ink-200">
          Ice time:{' '}
          {s_ice(g)}
        </p>
      )}
    </div>
  );
}

/** "68% · 52%": months with practices only, each kept whole so a phone never wraps a lone dash. */
function s_ice(g: SeasonGoal) {
  return g.ice
    .flatMap((v, i) => (v == null ? [] : [{ v, i }]))
    .map((x, n) => (
      <span key={x.i} className="whitespace-nowrap font-mono">
        {n > 0 && ' · '}
        {x.v}%
      </span>
    ));
}
