import Link from 'next/link';
import { redirect } from 'next/navigation';
import { requireTeam } from '@/lib/auth';
import { ATTRIBUTES, type Attribute } from '@/lib/progress/levels';
import { progressState } from '@/lib/progress/load';
import { getProgressStore } from '@/lib/progress/store';
import { canSeeReport, monthName, teamReport } from '@/lib/progress/report';
import { getAppStore } from '@/lib/app/store';
import { goalTarget, pace } from '@/lib/progress/pace';
import { ProgressTabs } from '../tabs';
import { goalDefaultDate, seasonDates } from '@/lib/plans/season-dates';
import { GoalEditor } from './editor';

export const dynamic = 'force-dynamic';

// Season goals (decisions 0030, 0031, 0065): the head coach sets a target score for each area, any or all seven,
// after the team's first finished report.
export default async function GoalsPage({ searchParams }: { searchParams: Promise<{ skill?: string }> }) {
  const { coach, team } = await requireTeam('/progress/goals');
  const { skill } = await searchParams;
  const state = await progressState(team, coach.id);
  if (state.kind !== 'ready') redirect('/progress');
  const back = (
    <Link href="/progress" className="text-sm text-rink-100">
      ← Progress
    </Link>
  );
  // Goals start from the newest report the head coach can see.
  const seen = state.rounds.find((r) => canSeeReport(state.scores, r.id, coach.id));
  if (!seen)
    return (
      <Shell back={back} title="Season goals">
        <p className="text-sm text-ink-200">{state.isHead ? 'Goals start from where the team is now. Score this month first, then set them from your report.' : 'Your head coach sets the team’s season goals. You’ll see them here once you’ve finished a progress report.'}</p>
        {state.isHead && state.open && state.scoring && (
          <Link href="/progress/score" className="mt-2 min-h-12 self-start rounded-full bg-rink-100 px-6 py-3 text-base font-semibold text-surface-100">
            Score {monthName(state.current!.month)}
          </Link>
        )}
      </Shell>
    );
  const report = teamReport(seen, state.scores);
  const now = Object.fromEntries(ATTRIBUTES.map((a) => [a, report.attributes.find((x) => x.attribute === a)?.score ?? null])) as Record<Attribute, number | null>;
  const groups = Object.fromEntries(ATTRIBUTES.map((a) => [a, (report.attributes.find((x) => x.attribute === a)?.groups ?? []).map((g) => ({ name: g.name, score: g.score }))])) as Record<Attribute, { name: string; score: number | null }[]>;
  // Each area's score in the months before the latest, from every report this coach can see.
  const earlier = state.rounds.filter((r) => r.month < seen.month && canSeeReport(state.scores, r.id, coach.id)).sort((x, y) => x.month.localeCompare(y.month));
  const earlierReports = earlier.map((r) => ({ label: monthName(r.month).slice(0, 3), report: teamReport(r, state.scores) }));
  const history = Object.fromEntries(ATTRIBUTES.map((a) => [a, earlierReports.flatMap((e) => { const score = e.report.attributes.find((x) => x.attribute === a)?.score; return score == null ? [] : [{ label: e.label, score }]; })])) as Record<Attribute, { label: string; score: number }[]>;
  const goals = await (await getProgressStore()).goals(team.id);
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Vancouver' });
  // The default end date is the season's end: the date the head coach set in Team settings, else the last practice in the calendar feed. With neither there is no default.
  const ice = await (await getAppStore()).iceTimes(team.id);
  // Where each saved goal stands against the pace line, from the newest report.
  const existing = goals.map((g) => {
    const base = state.rounds.find((r) => r.id === g.baselineRoundId);
    const baseMonth = base?.month ?? `${g.setAt.slice(0, 7)}-01`;
    const p = pace(g, { month: baseMonth, score: g.baselineScore }, seen.month >= baseMonth ? { month: seen.month, score: now[g.attribute] } : null, 0);
    return { id: g.id, attribute: g.attribute, targetScore: goalTarget(g), byDate: g.byDate, status: p.status, expected: p.expected };
  });
  return (
    <Shell back={back} title="Season goals" tabs={<ProgressTabs active="goals" />}>
      <p className="text-sm text-ink-200">
        {state.isHead
          ? `Set a goal for each skill you want to grow: one, a few or all seven. Change any of them, then save once. Goals start from your ${monthName(seen.month)} report, and a goal can sit at or below where the team is: it means keep it there. Plans lean toward goals that fall behind.`
          : 'The head coach sets the team’s season goals. Here is where each one stands.'}
      </p>
      <GoalEditor
        attributes={ATTRIBUTES}
        levels={state.levels.levels}
        now={now}
        groups={groups}
        history={history}
        existing={existing}
        defaultDate={goalDefaultDate(seasonDates(team, ice), today)}
        start={(ATTRIBUTES as readonly string[]).includes(skill ?? '') ? (skill as Attribute) : null}
        readOnly={!state.isHead}
      />
    </Shell>
  );
}

function Shell({ back, title, tabs, children }: { back: React.ReactNode; title: string; tabs?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4">
      {back}
      {tabs}
      <h1 className="font-display text-[28px] font-bold leading-tight">{title}</h1>
      {children}
    </div>
  );
}
