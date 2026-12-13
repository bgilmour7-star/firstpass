'use server';

import { skillById, topicById } from '@/lib/skills/library';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { requireTeam } from '@/lib/auth';
import { getAppStore } from '@/lib/app/store';
import { getProgressStore } from '@/lib/progress/store';
import { practiceSchema, type Practice, type Team } from '@/lib/plans/schema';
import { startPlan as startPlanFor } from '@/lib/plans/start-plan';
import { PRACTICE_TYPES, isScrimmageLike, type PracticeType } from '@/lib/plans/practice-type';
import { SESSION_MS, describeChange, type Snapshot } from '@/lib/plans/activity';
import type { AppStore } from '@/lib/app/store';
import { checkinInput, cleanMarks, practiceOver, rateUnits } from '@/lib/plans/checkin';
import { cookies } from 'next/headers';
import { SKIP_COOKIE, nextTarget, planNext } from '@/lib/plans/plan-next';
import { logError } from '@/lib/errors';
import { SKIP_KINDS, type SkipKind, type SkipSource } from '@/lib/home/skips';

const snap = (p: Practice): Snapshot => ({ blocks: p.blocks, status: p.status, attendance: p.attendance, minutes: p.minutes, startTime: p.startTime, date: p.date });
const shortDay = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString('en-CA', { weekday: 'short', month: 'short', day: 'numeric' });

/**
 * One line in the practice's edit log. Saves by the same coach within SESSION_MS merge into one
 * entry whose summary compares against the plan as it was when they started. Never blocks a save.
 */
async function logEdit(store: AppStore, coach: { id: string; name: string }, before: Practice, after: Practice, fixed?: string) {
  try {
    const last = await store.latestEdit(after.id);
    // Fixed events (created, shared) store no base, so later edits start a new entry instead of overwriting them.
    const sameSession = last && last.base && last.userId === coach.id && Date.now() - new Date(last.at).getTime() < SESSION_MS;
    const base = sameSession ? last.base! : snap(before);
    let summary = fixed;
    if (!summary) {
      const names = new Map((await store.libraryDrills()).map((d) => [d.id, d.funName]));
      summary = describeChange(base, snap(after), (id) => names.get(id));
    }
    if (sameSession && !fixed) await store.updateEdit(last.id, { summary, at: new Date().toISOString() });
    else await store.addEdit({ practiceId: after.id, teamId: after.teamId, userId: coach.id, editor: coach.name, summary, base: fixed ? null : base });
  } catch (e) {
    logError('[plans] edit log:', e);
  }
}

/** A new plan starts as a copy of the most recent one before it, or ready to run (decisions 0023, 0026). */
async function startPlan(team: Team, coachId: string, at: { date: string; startTime: string; minutes?: number; ice?: Practice['ice']; type?: PracticeType }) {
  return startPlanFor(await getAppStore(), team, coachId, at);
}

async function logCreated(coach: { id: string; name: string }, p: Practice, last: Practice | undefined) {
  const store = await getAppStore();
  await logEdit(store, coach, p, p, last ? `copied it from ${shortDay(last.date)}` : 'started the plan');
}

/** "Add a practice": a date and start the coach chose (prefilled with a guess, decision 0017). If it matches an
 * unplanned ice time from the calendar, the plan takes that ice time (length, half ice) as "Plan it" would. */
export async function createPractice(formData: FormData) {
  const { coach, team } = await requireTeam('/plans');
  const date = String(formData.get('date') ?? '');
  const startTime = String(formData.get('time') ?? '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(startTime)) redirect('/plans');
  const store = await getAppStore();
  const [plans, ice] = await Promise.all([store.listPractices(team.id), store.iceTimes(team.id).catch(() => [])]);
  const planned = new Set(plans.map((p) => p.id));
  const match = ice.find((x) => x.date === date && x.startTime === startTime && !x.cancelled && !(x.practiceId && planned.has(x.practiceId)));
  if (match) return planIceTime(match.id);
  const asked = PRACTICE_TYPES.find((t) => t === formData.get('type'));
  const { p, last } = await startPlan(team, coach.id, { date, startTime, type: asked });
  await logCreated(coach, p, last);
  revalidatePath('/plans');
  redirect(`/plans/${p.id}${last ? '?copied=' + last.date : ''}`);
}

/** "Plan it" on an ice time from the calendar: date, time and length come from the calendar. */
export async function planIceTime(iceId: string) {
  const { coach, team } = await requireTeam('/plans');
  const store = await getAppStore();
  const ice = (await store.iceTimes(team.id)).find((x) => x.id === iceId);
  if (!ice) redirect('/plans');
  if (ice.practiceId && (await store.getPractice(ice.practiceId))) redirect(`/plans/${ice.practiceId}`);
  const minutes = Math.min(120, Math.max(20, ice.minutes));
  const { p, last } = await startPlan(team, coach.id, { date: ice.date, startTime: ice.startTime, minutes, ice: ice.sharedWith ? 'half' : undefined, type: ice.sharedWith ? 'shared' : undefined });
  await logCreated(coach, p, last);
  await store.setIceTime(ice.id, { practiceId: p.id });
  revalidatePath('/plans');
  redirect(`/plans/${p.id}${last ? '?copied=' + last.date : ''}`);
}

/** "Not ours" hides an ice time; "Show again" brings it back. */
export async function ignoreIceTime(iceId: string, ignored: boolean) {
  const { team } = await requireTeam('/plans');
  const store = await getAppStore();
  if ((await store.iceTimes(team.id)).some((x) => x.id === iceId)) await store.setIceTime(iceId, { ignored });
  revalidatePath('/plans');
}

export async function savePractice(input: unknown): Promise<{ ok: true } | { ok: false; error: string }> {
  const { coach, team } = await requireTeam('/plans');
  const parsed = practiceSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? 'Check the plan.' };
  const store = await getAppStore();
  const existing = await store.getPractice(parsed.data.id);
  if (!existing || existing.teamId !== team.id || parsed.data.teamId !== team.id) return { ok: false, error: 'This plan belongs to another team.' };
  await store.savePractice(parsed.data);
  if (JSON.stringify(snap(existing)) !== JSON.stringify(snap(parsed.data))) await logEdit(store, coach, existing, parsed.data);
  revalidatePath('/plans');
  return { ok: true };
}

/** "Keep as is" on a suggestion from the check-in (decision 0022) or a season goal (0030): hidden for every coach on the team. */
export async function keepSuggestion(practiceId: string, key: string): Promise<{ ok: true; editor: string } | { ok: false; error: string }> {
  const { coach, team } = await requireTeam('/plans');
  if (!/^(flop|steam):[a-z0-9-]{1,70}$|^ready$|^goal:(Skating|Puck control|Passing|Shooting|Game sense|Effort & fun):[a-z0-9-]{1,50}$/.test(key)) return { ok: false, error: 'Unknown suggestion.' };
  const store = await getAppStore();
  const p = await store.getPractice(practiceId);
  if (!p || p.teamId !== team.id) return { ok: false, error: 'This plan belongs to another team.' };
  try {
    await store.keepSuggestion({ practiceId, teamId: team.id, userId: coach.id, editor: coach.name, key });
    return { ok: true, editor: coach.name };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'Could not save that.' };
  }
}

export async function deletePractice(id: string) {
  const { team } = await requireTeam('/plans');
  const store = await getAppStore();
  const existing = await store.getPractice(id);
  if (existing && existing.teamId === team.id) await store.deletePractice(id);
  revalidatePath('/plans');
  redirect('/plans');
}

export async function sharePlan(practiceId: string): Promise<{ ok: true; token: string; expiresAt: string } | { ok: false; error: string }> {
  const { coach, team } = await requireTeam('/plans');
  const store = await getAppStore();
  const p = await store.getPractice(practiceId);
  if (!p || p.teamId !== team.id) return { ok: false, error: 'This plan belongs to another team.' };
  const active = await store.activeShare(practiceId);
  const share = active ?? (await store.createShare(practiceId, team.id, coach.id));
  if (!active) await logEdit(store, coach, p, p, 'shared the plan');
  return { ok: true, ...share };
}

export async function stopSharing(practiceId: string): Promise<{ ok: boolean }> {
  const { team } = await requireTeam('/plans');
  const store = await getAppStore();
  const p = await store.getPractice(practiceId);
  if (!p || p.teamId !== team.id) return { ok: false };
  await store.revokeShares(practiceId);
  return { ok: true };
}

/**
 * Skip is final: this coach is never asked about this same thing again. Check-ins, scoring a round and making
 * a plan for ice all skip the same way; what was skipped stays reachable where it lives.
 */
export async function skipPrompt(source: SkipSource, kind: SkipKind, ref: string): Promise<void> {
  const { coach, team } = await requireTeam('/plans');
  if (!SKIP_KINDS.includes(kind) || !ref) return;
  const store = await getAppStore();
  // A check-in is about one of this team's practices; the other kinds' ids are the app's own.
  if (kind === 'checkin') {
    const p = await store.getPractice(ref);
    if (!p || p.teamId !== team.id) return;
  }
  await store.skipPrompt(kind, ref, coach.id, source === 'home' ? 'home' : 'plan');
  revalidatePath('/team');
  revalidatePath('/plans');
  revalidatePath('/today');
}

/** A coach's after-practice check-in. One per coach per practice; saving again replaces it. */
export async function saveCheckin(practiceId: string, input: unknown): Promise<{ ok: true; planned?: string; guessed?: boolean } | { ok: false; error: string }> {
  const { coach, team } = await requireTeam('/plans');
  const parsed = checkinInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'Something in the check-in didn’t look right. Try again.' };
  const store = await getAppStore();
  const p = await store.getPractice(practiceId);
  if (!p || p.teamId !== team.id) return { ok: false, error: 'This practice belongs to another team.' };
  const byId = new Map((await store.libraryDrills()).map((d) => [d.id, d]));
  const units = rateUnits(p, team, byId);
  const c = parsed.data;
  // A scrimmage has no drills to mark: the check-in is how it went, what to work on next, and a note.
  const scrimmage = isScrimmageLike(p.type);
  const lost = !scrimmage && (c.steam === 'bored' || c.steam === 'tired');
  const topicId = c.focus?.topic;
  const skillOk = !!c.focus?.skill && skillById.get(c.focus.skill)?.topic === topicId;
  const focus = scrimmage ? (topicId && topicById.has(topicId) ? { topic: topicId, skill: skillOk ? c.focus!.skill : null } : null) : undefined;
  try {
    await store.saveCheckin({
      ...c,
      ...(scrimmage ? { steam: null, ready: [] } : {}),
      focus,
      marks: scrimmage ? [] : cleanMarks(c.marks, units),
      steamFrom: lost && c.steamFrom && units.some((u) => u.key === c.steamFrom) ? c.steamFrom : null,
      practiceId: p.id,
      teamId: team.id,
      userId: coach.id,
      editor: coach.name,
      savedAt: new Date().toISOString(),
    });
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'Couldn’t save the check-in.' };
  }
  // A practice someone has checked in on has happened.
  if (p.status !== 'done' && practiceOver(p)) await store.savePractice({ ...p, status: 'done' });
  // The next practice plans itself when the team lets Firstpass update the plan (decision 0046).
  let planned: string | undefined;
  let guessed = false;
  if (team.planning !== 'ask') {
    try {
      const t = await nextTarget(store, team);
      guessed = !!t?.guessed;
      planned = (await planNext(store, team, coach, t, 'checkin'))?.id;
    } catch (e) {
      logError('[plans] plan next after check-in:', e);
    }
  }
  revalidatePath('/plans');
  revalidatePath('/today');
  revalidatePath(`/plans/${p.id}/check-in`);
  return { ok: true, planned, guessed };
}

/** "Plan Thursday now" at the end of a check-in (decision 0046). */
export async function planNextNow(fromPracticeId: string) {
  const { coach, team } = await requireTeam('/plans');
  const store = await getAppStore();
  const p = await planNext(store, team, coach, undefined, 'tap');
  revalidatePath('/plans');
  redirect(p ? `/plans/${p.id}?copied=${encodeURIComponent((await store.getPractice(fromPracticeId))?.date ?? '')}` : '/plans');
}

/** "Undo, I'll plan it": deletes the plan Firstpass just made and goes back to the check-in summary. */
export async function undoPlanned(plannedId: string, fromPracticeId: string) {
  const { team } = await requireTeam('/plans');
  const store = await getAppStore();
  const p = await store.getPractice(plannedId);
  if (!p || p.teamId !== team.id) redirect(`/plans/${fromPracticeId}/check-in?saved=1`);
  // Only the plan exactly as Firstpass made it: once anyone has changed it, it stays.
  const last = await store.latestEdit(plannedId).catch(() => null);
  // Edits keep a snapshot (base); the line Firstpass writes when it plans has none.
  if (p.status !== 'draft' || (last && last.base !== null)) redirect(`/plans/${fromPracticeId}/check-in?saved=1&kept=1`);
  await store.deletePractice(plannedId);
  await skipNext(p.date);
  revalidatePath('/plans');
  redirect(`/plans/${fromPracticeId}/check-in?saved=1&undone=1`);
}

/** "Not yet": leave the next practice for the coach; the day-before rule skips it on this device. */
export async function notYet(date: string) {
  await requireTeam('/plans');
  if (/^\d{4}-\d{2}-\d{2}$/.test(date)) await skipNext(date);
  redirect('/plans');
}

async function skipNext(date: string) {
  (await cookies()).set(SKIP_COOKIE, date, { maxAge: 3 * 24 * 3600, httpOnly: true, sameSite: 'lax', path: '/' });
}

/** A coach took a season-goal suggestion (decision 0030): counted for Admin → Analytics. Nothing comes back. */
export async function goalSuggestionTaken(practiceId: string, key: string, taken = true): Promise<void> {
  const { team } = await requireTeam('/plans');
  if (typeof practiceId !== 'string' || !/^goal:(Skating|Puck control|Passing|Shooting|Game sense|Effort & fun):[a-z0-9-]{1,50}$/.test(key)) return;
  const p = await (await getAppStore()).getPractice(practiceId);
  if (!p || p.teamId !== team.id) return;
  const store = await getProgressStore();
  // Undo takes it back, so a swap that was undone isn't counted.
  await (taken === false ? store.unrecordGoalTaken(practiceId, key) : store.recordGoalTaken(practiceId, key));
}
