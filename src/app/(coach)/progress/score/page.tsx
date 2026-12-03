import { redirect } from 'next/navigation';
import { requireTeam } from '@/lib/auth';
import { groupLevelsFor } from '@/lib/progress/group-levels';
import { progressState } from '@/lib/progress/load';
import { ratingContext } from '@/lib/progress/ratings';
import { monthName } from '@/lib/progress/report';
import { library } from '@/lib/skills/library';
import { RatingFlow, type RatingGroup } from './ratings-flow';

export const dynamic = 'force-dynamic';

// Monthly skill group ratings (decision 0063): about two minutes, once a month, saved as you go.
export default async function ScorePage() {
  const { coach, team } = await requireTeam('/progress/score');
  const state = await progressState(team, coach.id);
  if (state.kind !== 'ready') redirect('/progress');
  if (!state.current || !state.open || !state.scoring || state.mine?.finishedAt) redirect('/progress');
  const set = groupLevelsFor(team.ageGroup);
  if (!set) redirect('/progress');
  const groups: RatingGroup[] = library.topics.map((t) => ({
    id: t.id,
    name: t.name,
    area: t.area,
    lines: set.lines[t.id],
    examples: [1, 2, 3, 4, 5].map((lv) => library.skills.filter((s) => s.topic === t.id && s.u7Level === lv).map((s) => s.name)),
  }));
  const ctx = ratingContext(state.rounds, state.scores, coach.id, state.current.id);
  const prev = state.rounds.find((r) => r.id !== state.current!.id && state.scores.some((s) => s.roundId === r.id && s.finishedAt && s.ratings && Object.keys(s.ratings).length));
  return (
    <RatingFlow
      roundId={state.current.id}
      month={monthName(state.current.month)}
      previousMonth={prev ? monthName(prev.month) : null}
      groups={groups}
      initial={state.mine?.ratings ?? {}}
      mine={ctx.mine}
      avg={ctx.avg}
      seconds={state.mine?.seconds ?? 0}
    />
  );
}
