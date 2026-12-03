'use server';

import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/lib/auth';
import { AGE_GROUPS, type AgeGroup } from '@/lib/drills/schema';
import { themeProblems, themesDraftFile, type ThemesDraft } from '@/lib/skills/themes';
import { getThemeStore, live } from '@/lib/skills/themes-store';

export type PhasesResult = { ok: true } | { ok: false; error: string; problems?: string[] };

const asAge = (v: unknown): AgeGroup | null => (AGE_GROUPS as readonly string[]).includes(String(v)) ? (v as AgeGroup) : null;

/** Saves the working copy. It can be unfinished: only Publish needs it to be right. */
export async function saveThemes(age: string, input: unknown): Promise<PhasesResult> {
  const admin = await requireAdmin('/admin/phases');
  const a = asAge(age);
  if (!a) return { ok: false, error: 'Unknown age group.' };
  const parsed = themesDraftFile.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'Something in the phases didn’t look right. Check the names and lines aren’t too long.' };
  await (await getThemeStore()).saveDraft(a, parsed.data, admin.id);
  revalidatePath('/admin/phases');
  return { ok: true };
}

/**
 * Makes the working copy what coaches' seasons run on. Refuses while anything is wrong, and while it would
 * remove a theme a team is on: rename it or move it instead, so no team loses its place.
 */
export async function publishThemes(age: string, input: unknown): Promise<PhasesResult> {
  const admin = await requireAdmin('/admin/phases');
  const a = asAge(age);
  if (!a) return { ok: false, error: 'Unknown age group.' };
  const parsed = themesDraftFile.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'Something in the phases didn’t look right.' };
  const doc: ThemesDraft = parsed.data;
  const problems = themeProblems(doc);
  const store = await getThemeStore();
  const [set, usage] = await Promise.all([store.get(a), store.usage(a)]);
  const keeping = new Set(doc.themes.map((t) => t.id));
  for (const t of live(set)?.themes ?? []) {
    const n = usage[t.id] ?? 0;
    if (n > 0 && !keeping.has(t.id)) problems.push(`"${t.name}" is where ${n} team${n === 1 ? ' is' : 's are'} now, so it can’t be removed. Rename it or change what it works on instead.`);
  }
  if (problems.length) return { ok: false, error: 'Fix these before publishing.', problems };
  await store.publish(a, doc, admin.id);
  revalidatePath('/admin/phases');
  return { ok: true };
}

/** Throws away unpublished edits. */
export async function discardThemes(age: string): Promise<PhasesResult> {
  await requireAdmin('/admin/phases');
  const a = asAge(age);
  if (!a) return { ok: false, error: 'Unknown age group.' };
  await (await getThemeStore()).discardDraft(a);
  revalidatePath('/admin/phases');
  return { ok: true };
}
