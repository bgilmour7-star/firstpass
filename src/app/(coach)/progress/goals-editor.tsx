import { getAppStore } from '@/lib/app/store';
import { goalDefaultDate, seasonDates } from '@/lib/plans/season-dates';
import { goalTarget } from '@/lib/progress/pace';
import { ATTRIBUTES, type Attribute } from '@/lib/progress/levels';
import type { progressState } from '@/lib/progress/load';
import { getProgressStore } from '@/lib/progress/store';
import { canSeeReport, teamReport } from '@/lib/progress/report';
import type { Team } from '@/lib/plans/schema';
import { GoalsSheet } from './goals/sheet';

type Ready = Extract<Awaited<ReturnType<typeof progressState>>, { kind: 'ready' }>;

/**
 * The goals edit sheet (decisions 0071, 0072, 0076). It opens from `?edit=1` on either tab, over whichever tab the coach
 * is on, and starts from the latest report this coach can see. Head coach only. A row can start open from `?skill=`.
 */
export async function GoalsEditor({ team, state, coachId, skill }: { team: Team; state: Ready; coachId: string; skill?: string }) {
  if (!state.isHead) return null;
  const seen = state.rounds.find((r) => canSeeReport(state.scores, r.id, coachId));
  if (!seen) return null;
  const report = teamReport(seen, state.scores);
  const now = Object.fromEntries(ATTRIBUTES.map((a) => [a, report.attributes.find((x) => x.attribute === a)?.score ?? null])) as Record<Attribute, number | null>;
  const groups = Object.fromEntries(ATTRIBUTES.map((a) => [a, (report.attributes.find((x) => x.attribute === a)?.groups ?? []).map((g) => ({ name: g.name, score: g.score }))])) as Record<Attribute, { name: string; score: number | null }[]>;
  const [goals, ice] = await Promise.all([(await getProgressStore()).goals(team.id), (await getAppStore()).iceTimes(team.id)]);
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Vancouver' });
  return (
    <GoalsSheet
      levels={state.levels.levels}
      now={now}
      groups={groups}
      existing={goals.map((g) => ({ attribute: g.attribute, targetScore: goalTarget(g), byDate: g.byDate }))}
      // The default end date is the season's end: the date set in Team settings, else the last practice in the calendar feed.
      defaultDate={goalDefaultDate(seasonDates(team, ice), today)}
      focus={(ATTRIBUTES as readonly string[]).includes(skill ?? '') ? (skill as Attribute) : null}
    />
  );
}
