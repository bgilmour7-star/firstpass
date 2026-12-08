'use server';

import { revalidatePath } from 'next/cache';
import { requireAnalytics } from '@/lib/auth';
import { getFeedbackStore } from '@/lib/feedback/store';
import { statusUpdate } from '@/lib/feedback/schema';
import { logError } from '@/lib/errors';

// Brett sets where an item stands (decision 0067). RLS lets only can_see_analytics() update.
export async function setFeedbackStatus(raw: unknown): Promise<{ ok: true } | { ok: false; error: string }> {
  await requireAnalytics('/admin/feedback');
  const parsed = statusUpdate.safeParse(raw);
  if (!parsed.success) return { ok: false, error: 'Pick a status and keep the note under 1000 characters.' };
  const { id, status, note } = parsed.data;
  try {
    const store = await getFeedbackStore();
    if (!(await store.get(id))) return { ok: false, error: 'That item is gone.' };
    await store.setStatus(id, status, note || null);
  } catch (e) {
    logError('[feedback] status failed:', e instanceof Error ? e.message : '');
    return { ok: false, error: 'Couldn’t save that. Try again.' };
  }
  revalidatePath('/admin/feedback');
  revalidatePath(`/admin/feedback/${id}`);
  return { ok: true };
}
