'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireTeam, requireUser } from '@/lib/auth';
import { getAppStore } from '@/lib/app/store';
import { ATTRIBUTES } from '@/lib/progress/levels';
import { getProgressStore } from '@/lib/progress/store';
import { progressState } from '@/lib/progress/load';
import { canSeeReport, teamReport } from '@/lib/progress/report';
import { allRated, validRatings } from '@/lib/progress/ratings';

// Progress scoring (decision 0030). The database checks the round is open, the coach scores, and the
// counts fit the team; this only shapes the input.

const counts = z.tuple([z.number().int().min(0), z.number().int().min(0), z.number().int().min(0), z.number().int().min(0), z.number().int().min(0)]);
const input = z.object({
  roundId: z.string().min(1),
  answers: z.record(z.enum(ATTRIBUTES), counts),
  done: z.array(z.enum(ATTRIBUTES)),
  noChange: z.array(z.enum(ATTRIBUTES)),
  seconds: z.number().int().min(0).max(24 * 3600),
  finish: z.boolean(),
});

const MESSAGES: Record<string, string> = {
  'round-closed': 'This month’s scoring has closed. The next one opens after the first practice of next month.',
  'not-scoring': 'Your head coach has turned off progress scoring for you on this team.',
  'bad-ratings': 'Those ratings don’t look right. Reload and try again.',
  'bad-counts': 'Those numbers don’t fit the team. Check each level adds up to your skaters.',
  'progress-migration-missing': 'Progress scoring needs its database update first.',
};

export async function saveProgress(raw: unknown): Promise<{ ok: true } | { ok: false; error: string }> {
  const { coach, team } = await requireTeam('/progress');
  const parsed = input.safeParse(raw);
  if (!parsed.success) return { ok: false, error: 'Something didn’t add up. Try again.' };
  try {
    await (await getProgressStore()).saveScore(team.id, coach.id, parsed.data);
  } catch (e) {
    const key = e instanceof Error ? e.message : '';
    return { ok: false, error: MESSAGES[key] ?? 'Couldn’t save. Check your connection and try again.' };
  }
  if (parsed.data.finish) revalidatePath('/progress');
  return { ok: true };
}

const ratingsInput = z.object({ roundId: z.string().min(1), ratings: z.record(z.string(), z.number().int().min(1).max(5)), seconds: z.number().int().min(0).max(24 * 3600), finish: z.boolean() });

/** Skill group ratings (decision 0063): saved as you go, finished when all are in. */
export async function saveRatings(raw: unknown): Promise<{ ok: true } | { ok: false; error: string }> {
  const { coach, team } = await requireTeam('/progress');
  const parsed = ratingsInput.safeParse(raw);
  if (!parsed.success || !validRatings(parsed.data.ratings) || (parsed.data.finish && !allRated(parsed.data.ratings))) return { ok: false, error: MESSAGES['bad-ratings'] };
  try {
    await (await getProgressStore()).saveRatings(team.id, coach.id, parsed.data);
  } catch (e) {
    const key = e instanceof Error ? e.message : '';
    return { ok: false, error: MESSAGES[key] ?? 'Couldn’t save. Check your connection and try again.' };
  }
  if (parsed.data.finish) revalidatePath('/progress');
  return { ok: true };
}

/** Head coach: whether a coach on the team scores progress. */
export async function setProgressScoring(userId: string, on: boolean): Promise<{ ok: true } | { ok: false; error: string }> {
  const { team } = await requireTeam('/team');
  try {
    await (await getProgressStore()).setScoring(team.id, userId, on);
  } catch (e) {
    return { ok: false, error: e instanceof Error && e.message === 'not-head-coach' ? 'Only the head coach can change this.' : 'Couldn’t save that.' };
  }
  revalidatePath('/team');
  return { ok: true };
}

/** Each coach: whether they get the monthly progress emails, for one of their teams (set from Account, 0031). */
export async function setProgressEmails(teamId: string, on: boolean): Promise<{ ok: true } | { ok: false; error: string }> {
  const coach = await requireUser('/account');
  if (typeof teamId !== 'string' || typeof on !== 'boolean') return { ok: false, error: 'Something didn’t add up.' };
  if (!(await (await getAppStore()).myTeams(coach.id)).some((t) => t.id === teamId)) return { ok: false, error: 'You’re not on that team.' };
  try {
    await (await getProgressStore()).setEmails(teamId, coach.id, on);
  } catch (e) {
    return { ok: false, error: e instanceof Error && e.message === 'progress-migration-missing' ? 'Progress emails need their database update first.' : 'Couldn’t save that.' };
  }
  return { ok: true };
}

/** Head coach: email the coaches who haven't scored this month, now (once each per month). */
export async function sendProgressReminder(roundId: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const { team } = await requireTeam('/progress');
  if (typeof roundId !== 'string' || !roundId) return { ok: false, error: 'Something didn’t add up.' };
  const store = await getProgressStore();
  const rounds = (await store.rounds(team.id)) ?? [];
  if (!rounds.some((r) => r.id === roundId)) return { ok: false, error: 'That isn’t your team’s month.' };
  try {
    await store.remind(roundId);
  } catch (e) {
    const m = e instanceof Error ? e.message : '';
    return { ok: false, error: m === 'not-head-coach' ? 'Only the head coach can send a reminder.' : m === 'round-closed' ? 'This month’s scoring has closed.' : m === 'too-early' ? 'The scoring email goes out at 9:00 the morning after the first practice. You can send a reminder after that.' : m === 'progress-migration-missing' ? 'Reminders need their database update first.' : 'Couldn’t send that.' };
  }
  revalidatePath('/progress');
  return { ok: true };
}

const goalInput = z.object({
  attribute: z.enum(ATTRIBUTES),
  targetScore: z.number().min(1).max(5).refine((n) => n * 2 === Math.round(n * 2)),
  byDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});
const GOAL_MESSAGES: Record<string, string> = {
  'not-head-coach': 'Only the head coach sets season goals.',
  'no-report': 'Goals start from a finished progress report. Score this month first.',
  'bad-target': 'Pick a goal above where the team is now, up to 5.0.',
  'bad-date': 'Pick a date after today.',
  'goals-migration-missing': 'Season goals need their database update first.',
};

/** Head coach: set or change the season goal for one area, as a target score (decision 0065). */
export async function saveGoal(raw: unknown): Promise<{ ok: true } | { ok: false; error: string }> {
  const { coach, team } = await requireTeam('/progress/goals');
  const parsed = goalInput.safeParse(raw);
  if (!parsed.success) return { ok: false, error: 'Something didn’t add up. Try again.' };
  try {
    // The baseline is the area's score in the newest report this coach has finished, worked out here from the ratings.
    const state = await progressState(team, coach.id);
    if (state.kind !== 'ready') throw new Error('no-report');
    const seen = state.rounds.find((r) => canSeeReport(state.scores, r.id, coach.id));
    const baseline = seen ? teamReport(seen, state.scores).attributes.find((a) => a.attribute === parsed.data.attribute)?.score : null;
    if (!seen || baseline == null) throw new Error('no-report');
    await (await getProgressStore()).setGoalScore(team.id, coach.id, { ...parsed.data, baselineRoundId: seen.id, baseline });
  } catch (e) {
    const key = e instanceof Error ? e.message : '';
    return { ok: false, error: GOAL_MESSAGES[key] ?? 'Couldn’t save the goal.' };
  }
  revalidatePath('/progress');
  return { ok: true };
}

/** Head coach: remove a goal (kept as history). */
export async function removeGoal(goalId: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const { team } = await requireTeam('/progress/goals');
  if (typeof goalId !== 'string' || !goalId) return { ok: false, error: 'Something didn’t add up.' };
  try {
    await (await getProgressStore()).endGoal(team.id, goalId);
  } catch (e) {
    const key = e instanceof Error ? e.message : '';
    return { ok: false, error: GOAL_MESSAGES[key] ?? 'Couldn’t remove the goal.' };
  }
  revalidatePath('/progress');
  return { ok: true };
}
