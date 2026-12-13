import 'server-only';
import type { AppStore } from '../app/store';
import { copyBlocks, gameBlocks, scrimmageBlocks, startingAttendance, todayUnits, type Practice, type Team } from './schema';
import { firstPlan } from './first-plan';
import { drillsForAge } from '../drills/age';
import { copySource, isScrimmageLike, typeFor, type PracticeType } from './practice-type';

/**
 * A new plan starts as a copy of the most recent one before it (design decision). With nothing to
 * copy, the first one comes ready to run (decision 0023). Used by Plans and by Create a team (0026).
 */
export async function startPlan(store: AppStore, team: Team, coachId: string, at: { date: string; startTime: string; minutes?: number; ice?: Practice['ice']; type?: PracticeType }) {
  const all = await store.listPractices(team.id);
  const type = typeFor(all, at.date, at.type);
  // Copy the last practice of the same type, so a scrimmage day doesn't start as the skills plan (decision 0059).
  // A game always starts blank: warm-up, the game, a wrap-up (decision 0075).
  const last = type === 'game' ? undefined : copySource(all, at.date, type);
  // A rotation runs one station per group today; with fewer coaches, fewer groups (decision 0046).
  const attendance = startingAttendance(team);
  const stations = todayUnits(team, attendance).length;
  const minutes = at.minutes ?? last?.minutes ?? team.practiceMinutes;
  const blocks = last ? copyBlocks(last.blocks) : type === 'game' ? gameBlocks(minutes) : isScrimmageLike(type) ? scrimmageBlocks(minutes) : firstPlan(at.minutes ?? team.practiceMinutes, drillsForAge(await store.libraryDrills(), team.ageGroup).drills, stations, team.ageGroup, team.focus, team.coachesOnIce);
  const p = await store.createPractice(
    {
      teamId: team.id,
      date: at.date,
      startTime: at.startTime,
      minutes,
      ice: at.ice ?? (type === 'shared' ? 'half' : team.ice === 'full' ? 'full' : 'half'),
      type,
      status: 'draft',
      blocks,
      // Who's here is set fresh for each practice; it starts as the team's usual groups, or one per coach.
      attendance,
    },
    coachId,
  );
  return { p, last };
}
