import Link from 'next/link';
import { redirect } from 'next/navigation';
import { requireTeam } from '@/lib/auth';
import { ATTRIBUTES, type Attribute } from '@/lib/progress/levels';
import { progressState } from '@/lib/progress/load';
import { getProgressStore } from '@/lib/progress/store';
import { canSeeReport, monthName, teamReport } from '@/lib/progress/report';
import { getAppStore } from '@/lib/app/store';
import { goalTarget } from '@/lib/progress/pace';
import { goalDefaultDate, seasonDates } from '@/lib/plans/season-dates';
import { GoalEditor } from './editor';

export const dynamic = 'force-dynamic';

// Season goals (decisions 0030, 0031, 0065): the head coach sets a target score for each area, any or all seven,
// after the team's first finished report.
export default async function GoalsPage({ searchParams }: { searchParams: Promise<{ skill?: string }> }) {
  const { coach, team } = await requireTeam('/progress/goals/edit');
  const { skill } = await searchParams;
  const state = await progressState(team, coach.id);
  if (state.kind !== 'ready') redirect('/progress/goals');
  const back = (
    <Link href="/progress/goals" className="text-sm text-rink-100">
      ← Season goals
    </Link>
  );
  if (!state.isHead)
    return (
      <Shell back={back} title="Season goals">
        <p className="text-sm text-ink-200">Your head coach sets the team’s season goals. You’ll see them on the progress report.</p>
      </Shell>
    );
  // Goals start from the newest report the head coach can see.
  const seen = state.rounds.find((r) => canSeeReport(state.scores, r.id, coach.id));
  if (!seen)
    return (
      <Shell back={back} title="Season goals">
        <p className="text-sm text-ink-200">Goals start from where the team is now. Score this month first, then set them from your report.</p>
        {state.open && state.scoring && (
          <Link href="/progress/score" className="mt-2 min-h-12 self-start rounded-full bg-rink-100 px-6 py-3 text-base font-semibold text-surface-100">
            Score {monthName(state.current!.month)}
          </Link>
        )}
      </Shell>
    );
  const report = teamReport(seen, state.scores);
  const now = Object.fromEntries(ATTRIBUTES.map((a) => [a, report.attributes.find((x) => x.attribute === a)?.score ?? null])) as Record<Attribute, number | null>;
  const groups = Object.fromEntries(ATTRIBUTES.map((a) => [a, (report.attributes.find((x) => x.attribute === a)?.groups ?? []).map((g) => ({ name: g.name, score: g.score }))])) as Record<Attribute, { name: string; score: number | null }[]>;
  const goals = await (await getProgressStore()).goals(team.id);
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Vancouver' });
  // The default end date is the season's end: the date the head coach set in Team settings, else the last practice in the calendar feed. With neither there is no default.
  const ice = await (await getAppStore()).iceTimes(team.id);
  return (
    <Shell back={back} title="Season goals">
      <p className="text-sm text-ink-200">
        Set a goal for each skill you want to grow: one, a few or all seven. Pick the score you’d like the team to reach by the end of the season. It starts from your {monthName(seen.month)} report. Plans lean toward goals that fall behind.
      </p>
      <GoalEditor
        attributes={ATTRIBUTES}
        levels={state.levels.levels}
        now={now}
        groups={groups}
        existing={goals.map((g) => ({ id: g.id, attribute: g.attribute, targetScore: goalTarget(g), byDate: g.byDate }))}
        defaultDate={goalDefaultDate(seasonDates(team, ice), today)}
        start={(ATTRIBUTES as readonly string[]).includes(skill ?? '') ? (skill as Attribute) : null}
      />
    </Shell>
  );
}

function Shell({ back, title, children }: { back: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto flex max-w-xl flex-col gap-4">
      {back}
      <h1 className="font-display text-[28px] font-bold leading-tight">{title}</h1>
      {children}
    </div>
  );
}
