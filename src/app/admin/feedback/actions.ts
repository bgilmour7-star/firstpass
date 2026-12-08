'use server';

import { revalidatePath } from 'next/cache';
import { requireAnalytics } from '@/lib/auth';
import { getFeedbackStore } from '@/lib/feedback/store';
import { issueInput, statusUpdate } from '@/lib/feedback/schema';
import { buildIssueBody, createIssue, labelsFor } from '@/lib/feedback/github';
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

// Brett makes a GitHub ticket from an item (decision 0067). The repo is public: see src/lib/feedback/github.ts.
export async function createFeedbackIssue(raw: unknown): Promise<{ ok: true; issue: number } | { ok: false; error: string }> {
  await requireAnalytics('/admin/feedback');
  const parsed = issueInput.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? 'Check the ticket and try again.' };
  const { id, title, ...opts } = parsed.data;
  const store = await getFeedbackStore();
  const item = await store.get(id).catch(() => null);
  if (!item) return { ok: false, error: 'That item is gone.' };
  if (item.githubIssue) return { ok: true, issue: item.githubIssue };
  let issue: number;
  try {
    issue = await createIssue(title, buildIssueBody(item, opts), labelsFor(item.kind));
  } catch (e) {
    const m = e instanceof Error ? e.message : '';
    if (m === 'github-not-configured') return { ok: false, error: 'GitHub isn’t connected yet. Add GITHUB_TOKEN in Vercel.' };
    logError('[feedback] github issue failed:', m);
    if (m === 'github-timeout') return { ok: false, error: 'GitHub didn’t answer. Check GitHub for a new ticket before you try again.' };
    return { ok: false, error: m === 'github-401' || m === 'github-403' ? 'GitHub refused the token. Check that it can write issues.' : 'GitHub didn’t take that. Try again in a minute.' };
  }
  // The ticket exists now: if remembering its number fails, say so rather than inviting a second ticket.
  try {
    // false: another tab or a retry attached a ticket first, so this one is a duplicate Brett should close.
    if (!(await store.setGithubIssue(id, issue))) return { ok: false, error: `This item already has a ticket. #${issue} was made by mistake: close it on GitHub.` };
  } catch (e) {
    logError('[feedback] saving issue number failed:', e instanceof Error ? e.message : '');
    return { ok: false, error: `Ticket #${issue} was created, but saving its number failed. Don’t press again; note #${issue}.` };
  }
  revalidatePath('/admin/feedback');
  revalidatePath(`/admin/feedback/${id}`);
  return { ok: true, issue };
}
