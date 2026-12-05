'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { TEAM_COOKIE } from '@/lib/nav';
import { requireTeam, requireUser } from '@/lib/auth';
import { getAppStore } from '@/lib/app/store';
import { teamSchema } from '@/lib/plans/schema';
import { checkEffectiveSeason } from '@/lib/plans/season-dates';
import { AGE_GROUPS, type AgeGroup } from '@/lib/drills/schema';
import { readCalendar, syncCalendar, todayLocal } from '@/lib/calendar/sync';
import { headCoachEmail, inviteEmail } from '@/lib/email/account-emails';
import { SITE, sendEmail } from '@/lib/email/layout';
import { logError } from '@/lib/errors';
import { startOfPhase } from '@/lib/skills/season';
import { getThemeStore, live } from '@/lib/skills/themes-store';

/** Make a team the active one (decision 0026). Only a team the coach is on; anything else is ignored. */
export async function setActiveTeam(teamId: string): Promise<boolean> {
  const coach = await requireUser('/team');
  if (!(await (await getAppStore()).myTeam(coach.id, teamId))) return false;
  (await cookies()).set(TEAM_COOKIE, teamId, { path: '/', maxAge: 31536000, sameSite: 'lax', httpOnly: true, secure: process.env.NODE_ENV === 'production' });
  return true;
}

/** The team switcher (rail and phone drawer): switch, then land on that team's page or where they asked. */
export async function switchTeam(teamId: string, next = '/team') {
  await setActiveTeam(teamId);
  revalidatePath('/', 'layout');
  redirect(next.startsWith('/') && !next.startsWith('//') ? next : '/team');
}

/** Mid-season teams pick a starting phase in one tap (16.3): the season starts at its first theme, today. */
export async function setSeasonPhase(phaseId: string | null): Promise<{ ok: true } | { ok: false; error: string }> {
  const { team } = await requireTeam('/team');
  // The phases a team picks from are the published set for its age group (decision 0061).
  const set = live(await (await getThemeStore()).get(((AGE_GROUPS as readonly string[]).includes(team.ageGroup) ? team.ageGroup : 'U7') as AgeGroup));
  const season = phaseId && set ? startOfPhase(phaseId, todayLocal(), set) : null;
  if (phaseId && !season) return { ok: false, error: 'That phase no longer exists.' };
  try {
    await (await getAppStore()).updateTeam({ ...team, season });
  } catch {
    return { ok: false, error: 'Only the head coach can change this.' };
  }
  revalidatePath('/team');
  return { ok: true };
}

/** Save one section of the team from its drawer (decision 0026). Head coach only (RLS too). */
export async function saveTeam(input: unknown): Promise<{ ok: true } | { ok: false; error: string }> {
  const { team } = await requireTeam('/team');
  const parsed = teamSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? 'Check the fields.' };
  if (parsed.data.id !== team.id) return { ok: false, error: 'You can only edit your own team.' };
  if (!(AGE_GROUPS as readonly string[]).includes(parsed.data.ageGroup)) return { ok: false, error: 'Pick an age group from U5 to U13.' };
  const ice = await (await getAppStore()).iceTimes(team.id).catch(() => []);
  const badSeason = checkEffectiveSeason(parsed.data.seasonStart, parsed.data.seasonEnd, ice);
  if (badSeason) return { ok: false, error: badSeason };
  try {
    await (await getAppStore()).updateTeam(parsed.data);
  } catch {
    return { ok: false, error: 'Only the head coach can change team settings.' };
  }
  revalidatePath('/', 'layout');
  return { ok: true };
}

/** A coach leaves the active team; the next team they're on becomes active. */
export async function leaveTeam(): Promise<{ ok: false; error: string } | void> {
  const { coach, team } = await requireTeam('/team');
  try {
    await (await getAppStore()).leaveTeam(team.id, coach.id);
  } catch (e) {
    const m = e instanceof Error ? e.message : '';
    if (m === 'head-coach-leaves') return { ok: false, error: 'You’re the head coach, so the team can’t be left without you. Delete it instead.' };
    if (m === 'teams-migration-missing') return { ok: false, error: 'Leaving a team needs a one-time database update (supabase/migrations/20261028000000_multi_team_and_older_interest.sql).' };
    logError('[team] leaving failed:', m);
    return { ok: false, error: 'Couldn’t leave just now. Try again in a minute.' };
  }
  (await cookies()).delete(TEAM_COOKIE);
  revalidatePath('/', 'layout');
  redirect('/team');
}

/** Head coach: delete the active team, its plans and check-ins. They type the team's name to confirm. */
export async function deleteTeam(typedName: string): Promise<{ ok: false; error: string } | void> {
  const { team } = await requireTeam('/team');
  if (typedName.trim().toLowerCase() !== team.name.trim().toLowerCase()) return { ok: false, error: `Type ${team.name} to confirm.` };
  try {
    await (await getAppStore()).deleteTeam(team.id);
  } catch (e) {
    const m = e instanceof Error ? e.message : '';
    if (m === 'not-head-coach') return { ok: false, error: 'Only the head coach can delete the team.' };
    logError('[team] deleting failed:', m);
    return { ok: false, error: 'Couldn’t delete it just now. Try again in a minute.' };
  }
  (await cookies()).delete(TEAM_COOKIE);
  revalidatePath('/', 'layout');
  redirect('/team');
}

export type CalendarCheck = { ok: true; practices: number; games: number; next: { date: string; startTime: string; title: string; rink: string; sharedWith: string | null }[] } | { ok: false; error: string };

/** Save the team's calendar link (head coach), read it once and say what it found. */
export async function saveCalendar(raw: string): Promise<CalendarCheck> {
  const { team } = await requireTeam('/team');
  const read = await readCalendar(raw);
  if (!read.ok) return read;
  const store = await getAppStore();
  try {
    await store.setCalendar(team.id, read.url);
  } catch (e) {
    return { ok: false, error: calendarError(e) };
  }
  const sync = await syncCalendar(store, team.id, { force: true });
  if (sync.status === 'error') return { ok: false, error: sync.error };
  const today = todayLocal();
  const next = read.events
    .filter((e) => e.kind === 'practice' && !e.cancelled && e.date >= today)
    .slice(0, 4)
    .map(({ date, startTime, title, rink, sharedWith }) => ({ date, startTime, title, rink, sharedWith }));
  revalidatePath('/plans');
  return { ok: true, practices: sync.status === 'ok' ? sync.practices : 0, games: sync.status === 'ok' ? sync.games : 0, next };
}

export async function removeCalendar(): Promise<{ ok: boolean; error?: string }> {
  const { team } = await requireTeam('/team');
  try {
    await (await getAppStore()).setCalendar(team.id, null);
  } catch (e) {
    return { ok: false, error: calendarError(e) };
  }
  revalidatePath('/plans');
  return { ok: true };
}

function calendarError(e: unknown): string {
  const m = e instanceof Error ? e.message : '';
  if (m === 'calendar-migration-missing') return 'The calendar isn’t set up in the database yet. Run supabase/migrations/20261016000000_calendar.sql in the Supabase SQL editor, then try again.';
  if (m === 'not-head-coach') return 'Only the head coach can change the calendar link.';
  logError('[calendar] saving the link failed:', m);
  return 'Couldn’t save the link. Try again in a minute.';
}

/**
 * The coach's own after-practice email setting (decision 0010), for one of their teams (0031: set from
 * Account). Each coach decides for themselves; the database function only ever changes the caller's row.
 */
export async function setCheckinEmails(teamId: string, on: boolean): Promise<{ ok: boolean; error?: string }> {
  const coach = await requireUser('/account');
  if (typeof teamId !== 'string' || typeof on !== 'boolean') return { ok: false, error: 'Something didn’t add up.' };
  const store = await getAppStore();
  if (!(await store.myTeams(coach.id)).some((t) => t.id === teamId)) return { ok: false, error: 'You’re not on that team.' };
  try {
    await store.setCheckinEmails(teamId, coach.id, on);
  } catch (e) {
    const m = e instanceof Error ? e.message : '';
    if (m === 'email-migration-missing') return { ok: false, error: 'Emails aren’t set up in the database yet. Run supabase/migrations/20261021000000_checkin_emails.sql in the Supabase SQL editor.' };
    logError('[checkin-email] saving the setting failed:', m);
    return { ok: false, error: 'Couldn’t save that. Try again in a minute.' };
  }
  return { ok: true };
}

type CoachResult = { ok: true; code?: string | null } | { ok: false; error: string };

function coachError(e: unknown): string {
  const m = e instanceof Error ? e.message : '';
  if (m === 'not-head-coach') return 'Only the head coach can do that.';
  if (m === 'not-yourself') return 'You can’t remove yourself: the team needs its head coach.';
  if (m === 'join-migration-missing') return 'Join links aren’t set up in the database yet. Run supabase/migrations/20261022000000_team_join_link.sql in the Supabase SQL editor.';
  logError('[coaches] change failed:', m);
  return 'Couldn’t save that. Try again in a minute.';
}

/** Head coach: a new join link. Any old link stops working (decision 0011). */
export async function newJoinLink(): Promise<CoachResult> {
  const { team } = await requireTeam('/team');
  try {
    return { ok: true, code: await (await getAppStore()).newJoinCode(team.id) };
  } catch (e) {
    return { ok: false, error: coachError(e) };
  }
}

/** Head coach: turn the join link off. Coaches already on the team stay. */
export async function turnOffJoinLink(): Promise<CoachResult> {
  const { team } = await requireTeam('/team');
  try {
    await (await getAppStore()).turnOffJoinCode(team.id);
    return { ok: true, code: null };
  } catch (e) {
    return { ok: false, error: coachError(e) };
  }
}

/** Head coach: take a coach off the team. */
export async function removeCoach(userId: string): Promise<CoachResult> {
  const { team } = await requireTeam('/team');
  try {
    await (await getAppStore()).removeCoach(team.id, userId);
  } catch (e) {
    return { ok: false, error: coachError(e) };
  }
  revalidatePath('/team');
  return { ok: true };
}

/**
 * Head coach: hand the team to another coach already on it (decision 0026). They become head coach,
 * you become a coach and can leave after. They get an email. The team and its history stay.
 */
export async function handOverTeam(userId: string): Promise<CoachResult> {
  const { coach, team } = await requireTeam('/team');
  const store = await getAppStore();
  try {
    await store.handOverTeam(team.id, coach.id, userId);
  } catch (e) {
    const m = e instanceof Error ? e.message : '';
    if (m === 'not-on-team') return { ok: false, error: 'They’re not on the team. Invite them first, then make them head coach.' };
    if (m === 'teams-migration-missing') return { ok: false, error: 'Handing over needs a one-time database update (supabase/migrations/20261028000000_multi_team_and_older_interest.sql).' };
    return { ok: false, error: coachError(e) };
  }
  // Never blocks the hand-over.
  const to = (await store.coaches(team.id).catch(() => [])).find((c) => c.userId === userId);
  if (to?.email.includes('@')) await sendEmail(to.email, headCoachEmail({ from: coach.name, teamName: team.name, teamUrl: `${SITE}/team` }), 'head-coach', `head-${team.id}-${userId}`).catch(() => false);
  revalidatePath('/', 'layout');
  return { ok: true };
}

/** Head coach: email the team's join link to a coach (decision 0013). Their address is filled in when they open it. */
export async function sendInvite(raw: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const { coach, team } = await requireTeam('/team');
  const to = raw.trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(to)) return { ok: false, error: 'Enter their email, like coach@example.com.' };
  const store = await getAppStore();
  const [coaches, code] = await Promise.all([store.coaches(team.id), store.joinCode(team.id)]);
  if (coaches.find((c) => c.userId === coach.id)?.role !== 'head_coach') return { ok: false, error: 'Only the head coach can invite coaches.' };
  if (coaches.some((c) => c.email.toLowerCase() === to)) return { ok: false, error: 'They’re already on the team.' };
  if (!code) return { ok: false, error: 'Turn on the join link first.' };
  const joinUrl = `${SITE}/join/${code}?email=${encodeURIComponent(to)}`;
  const sent = await sendEmail(to, inviteEmail({ inviter: coach.name, teamName: team.name, to, joinUrl }), 'invite');
  return sent ? { ok: true } : { ok: false, error: 'Couldn’t send it just now. Copy the link and send it yourself.' };
}
