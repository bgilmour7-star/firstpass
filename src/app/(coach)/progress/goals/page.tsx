import Link from 'next/link';
import { redirect } from 'next/navigation';
import { requireTeam } from '@/lib/auth';
import { ATTRIBUTES, type Attribute } from '@/lib/progress/levels';
import { progressState } from '@/lib/progress/load';
import { getProgressStore } from '@/lib/progress/store';
import { canSeeReport, monthName, teamReport } from '@/lib/progress/report';
import { goalTarget, pace } from '@/lib/progress/pace';
import { LinkButton } from '@/components/ui/button';
import type { ProgressRow } from '@/lib/home/progress-view';
import { ProgressTabs } from '../tabs';
import { GoalsOverview } from './overview';

export const dynamic = 'force-dynamic';

// Season goals, the overview (decisions 0071, 0072): where every goal stands, read only. Changing goals is its own screen,
// so the lanes are never busy with editing.
export default async function GoalsPage() {
  const { coach, team } = await requireTeam('/progress/goals');
  const state = await progressState(team, coach.id);
  if (state.kind !== 'ready') redirect('/progress');
  const seen = state.rounds.find((r) => canSeeReport(state.scores, r.id, coach.id));
  const header = (
    <>
      <Link href="/progress" className="text-sm text-rink-100">
        ← Progress
      </Link>
      <ProgressTabs active="goals" />
      <h1 className="font-display text-[28px] font-bold leading-tight">Season goals</h1>
    </>
  );
  if (!seen)
    return (
      <div className="mx-auto flex max-w-3xl flex-col gap-4">
        {header}
        <p className="text-sm text-ink-200">{state.isHead ? 'Goals start from where the team is now. Score this month first, then set them from your report.' : 'Your head coach sets the team’s season goals. You’ll see them here once you’ve finished a progress report.'}</p>
        {state.isHead && state.open && state.scoring && (
          <LinkButton href="/progress/score" size="lg" className="self-start">
            Score {monthName(state.current!.month)}
          </LinkButton>
        )}
      </div>
    );
  const report = teamReport(seen, state.scores);
  const now = (a: Attribute) => report.attributes.find((x) => x.attribute === a)?.score ?? null;
  const earlier = state.rounds.filter((r) => r.month < seen.month && canSeeReport(state.scores, r.id, coach.id)).sort((x, y) => x.month.localeCompare(y.month)).map((r) => teamReport(r, state.scores));
  const goals = await (await getProgressStore()).goals(team.id);
  const goalOf = new Map(goals.map((g) => [g.attribute as string, g]));

  const rows = ATTRIBUTES.map((a) => {
    const g = goalOf.get(a);
    const score = now(a);
    let goal: ProgressRow['goal'] = null;
    if (g && score != null) {
      const base = state.rounds.find((r) => r.id === g.baselineRoundId);
      const baseMonth = base?.month ?? `${g.setAt.slice(0, 7)}-01`;
      const p = pace(g, { month: baseMonth, score: g.baselineScore }, seen.month >= baseMonth ? { month: seen.month, score } : null, 0);
      goal = { target: goalTarget(g), expected: p.expected, status: p.status, byDate: g.byDate };
    }
    const history = earlier.flatMap((r) => {
      const s = r.attributes.find((x) => x.attribute === a)?.score;
      return s == null ? [] : [s];
    });
    return { attribute: a, now: score, before: null, history, goal } satisfies ProgressRow;
  });

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="flex flex-col gap-4">{header}</div>
      <GoalsOverview rows={rows} isHead={state.isHead} />
    </div>
  );
}
