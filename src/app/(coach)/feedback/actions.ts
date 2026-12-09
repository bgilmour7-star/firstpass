'use server';

import { revalidatePath } from 'next/cache';
import { currentTeam, requireUser } from '@/lib/auth';
import { getFeedbackStore } from '@/lib/feedback/store';
import { DAILY_LIMIT, feedbackInput } from '@/lib/feedback/schema';
import { logError } from '@/lib/errors';
import { parseScreenshot } from '@/lib/feedback/screenshot';

// A coach sends feedback from the sheet in the left menu (decision 0067). Brett reads it in Admin → Feedback.
export async function sendFeedback(raw: unknown, screenshot?: unknown): Promise<{ ok: true; pictureFailed?: boolean } | { ok: false; error: string }> {
  const coach = await requireUser('/feedback');
  const parsed = feedbackInput.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? 'Check what you wrote and try again.' };
  const team = await currentTeam(coach.id).catch(() => null);
  const appVersion = (process.env.VERCEL_GIT_COMMIT_SHA ?? 'dev').slice(0, 7);
  const store = await getFeedbackStore();
  let created;
  try {
    created = await store.create(parsed.data, { userId: coach.id, teamId: team?.id ?? null, appVersion });
  } catch (e) {
    const m = e instanceof Error ? e.message : '';
    if (m === 'feedback-limit') return { ok: false, error: `That’s ${DAILY_LIMIT} for today. Send the rest tomorrow, or tell us at the next practice.` };
    if (m === 'feedback-migration-missing') return { ok: false, error: 'Feedback isn’t switched on yet. Try again in a few minutes.' };
    logError('[feedback] sending failed:', m);
    return { ok: false, error: 'Couldn’t send that. Try again in a minute.' };
  }
  // The picture is optional and comes second: if it fails the feedback is already in, and she's told.
  let pictureFailed = false;
  if (screenshot !== undefined && screenshot !== null) {
    const bytes = parseScreenshot(screenshot);
    pictureFailed = !bytes || !(await store.attachScreenshot(created.id, coach.id, bytes).catch(() => false));
  }
  revalidatePath('/feedback');
  return pictureFailed ? { ok: true, pictureFailed: true } : { ok: true };
}
