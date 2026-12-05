'use server';

import { revalidatePath } from 'next/cache';
import { requireAnalytics } from '@/lib/auth';
import { getConversionsStore } from '@/lib/conversions/store';
import { logError } from '@/lib/errors';

// Brett's Conversions actions (decision 0066). requireAnalytics() first; RLS enforces the same rule.

export type ActionResult = { ok: true } | { ok: false; error: string };
const ID = /^[0-9a-z-]{3,64}$/i;

/** Mark someone as internal (Brett's own accounts) so Conversions leaves them out by default. */
export async function setInternal(personId: string, internal: boolean): Promise<ActionResult> {
  await requireAnalytics('/admin/coaches');
  if (!ID.test(personId)) return { ok: false, error: 'Couldn’t save. Try again.' };
  try {
    await (await getConversionsStore()).setInternal(personId, internal === true);
  } catch (e) {
    logError('[conversions] internal switch failed:', e instanceof Error ? e.message : e);
    return { ok: false, error: 'Couldn’t save. Try again.' };
  }
  ['/admin/conversions', '/admin/coaches'].forEach((p) => revalidatePath(p));
  return { ok: true };
}
