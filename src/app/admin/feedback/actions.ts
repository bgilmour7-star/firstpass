'use server';

import { revalidatePath } from 'next/cache';
import { requireAnalytics } from '@/lib/auth';
import { getFeedbackStore } from '@/lib/feedback/store';
import { isFinal, issueInput, mailLogInput, replyInput, statusUpdate } from '@/lib/feedback/schema';
import { SITE, FROM_BRETT, sendEmail } from '@/lib/email/layout';
import { feedbackReplyEmail, resolutionEmail } from '@/lib/email/feedback-emails';
import { buildIssueBody, createIssue, labelsFor } from '@/lib/feedback/github';
import { logError } from '@/lib/errors';
import type { Feedback } from '@/lib/feedback/schema';

// Brett sets where an item stands (decision 0067). RLS lets only can_see_analytics() update. Closing an item (Done,
// Answered, Won't do) emails the coach once, and only if she said that's OK.
export type StatusResult = { ok: true; email: 'sent' | 'none' | 'off' | 'failed' } | { ok: false; error: string };

export async function setFeedbackStatus(raw: unknown): Promise<StatusResult> {
  await requireAnalytics('/admin/feedback');
  const parsed = statusUpdate.safeParse(raw);
  if (!parsed.success) return { ok: false, error: 'Pick a status and keep the note under 1000 characters.' };
  const { id, status, note } = parsed.data;
  let email: 'sent' | 'none' | 'off' | 'failed' = 'none';
  try {
    const store = await getFeedbackStore();
    const item = await store.get(id);
    if (!item) return { ok: false, error: 'That item is gone.' };
    await store.setStatus(id, status, note || null);
    if (isFinal(status)) email = item.replyOk ? await sendResolution(store, { ...item, status, coachNote: note || null }) : 'off';
  } catch (e) {
    logError('[feedback] status failed:', e instanceof Error ? e.message : '');
    return { ok: false, error: 'Couldn’t save that. Try again.' };
  }
  revalidatePath('/admin/feedback');
  revalidatePath(`/admin/feedback/${id}`);
  return { ok: true, email };
}

/** The one closing email. The claim means a second save, a second tab or a retry can't send it twice. */
async function sendResolution(store: Awaited<ReturnType<typeof getFeedbackStore>>, item: Feedback): Promise<'sent' | 'none' | 'failed'> {
  if (item.status === 'new' || item.status === 'triaged' || item.status === 'planned') return 'none';
  if (!(await store.claimResolutionEmail(item.id))) return 'none';
  const contact = await store.contact(item.id).catch(() => null);
  if (!contact) {
    await store.releaseResolutionEmail(item.id);
    return 'none';
  }
  const mail = resolutionEmail({
    firstName: contact.firstName,
    status: item.status,
    kind: item.kind,
    body: item.body,
    sentOn: new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Vancouver', month: 'short', day: 'numeric' }).format(new Date(item.createdAt)),
    note: item.coachNote,
    ticket: item.githubIssue,
    url: `${SITE}/feedback`,
  });
  const sent = await sendEmail(contact.email, mail, 'feedback-resolved', `feedback-resolved-${item.id}`);
  if (!sent) {
    await store.releaseResolutionEmail(item.id);
    return 'failed';
  }
  await store.logMail(item.id, 'resolution', 'firstpass', mail.subject).catch(() => undefined);
  return 'sent';
}

type Plain = { ok: true } | { ok: false; error: string };

// Brett writes to the coach from the item. Sent from Firstpass (reply goes to Brett), logged on the item.
export async function sendFeedbackReply(raw: unknown): Promise<Plain> {
  await requireAnalytics('/admin/feedback');
  const p = replyInput.safeParse(raw);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message ?? 'Check the message and try again.' };
  const store = await getFeedbackStore();
  const item = await store.get(p.data.id).catch(() => null);
  if (!item) return { ok: false, error: 'That item is gone.' };
  if (!item.replyOk) return { ok: false, error: 'This coach asked not to be emailed about it.' };
  const contact = await store.contact(item.id).catch(() => null);
  if (!contact) return { ok: false, error: 'No address to send to here. Use Copy and send it yourself.' };
  const mail = feedbackReplyEmail({ firstName: contact.firstName, subject: p.data.subject, text: p.data.body });
  // No idempotency key: two different messages to the same coach are both wanted.
  if (!(await sendEmail(contact.email, mail, 'feedback-reply', { from: FROM_BRETT, headers: { 'Reply-To': 'hello@firstpass.coach' } }))) return { ok: false, error: 'The email didn’t go out. Try again in a minute.' };
  await store.logMail(item.id, 'reply', 'firstpass', p.data.subject).catch((e) => logError('[feedback] mail log failed:', e instanceof Error ? e.message : ''));
  revalidatePath(`/admin/feedback/${item.id}`);
  return { ok: true };
}

// "Open in my mail app": the address is looked up here, only when he asks, so it isn't in the page. Logged as sent
// from his own mail app (we can't see whether he pressed Send there).
export async function mailAppLink(raw: unknown): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  await requireAnalytics('/admin/feedback');
  const p = replyInput.safeParse(raw);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message ?? 'Check the message and try again.' };
  const store = await getFeedbackStore();
  const item = await store.get(p.data.id).catch(() => null);
  if (!item) return { ok: false, error: 'That item is gone.' };
  const contact = await store.contact(item.id).catch(() => null);
  if (!contact) return { ok: false, error: 'No address to open here. Use Copy.' };
  await store.logMail(item.id, 'reply', 'mail-app', p.data.subject).catch(() => undefined);
  revalidatePath(`/admin/feedback/${item.id}`);
  return { ok: true, url: `mailto:${contact.email}?subject=${encodeURIComponent(p.data.subject)}&body=${encodeURIComponent(p.data.body)}` };
}

export async function logFeedbackCopy(raw: unknown): Promise<Plain> {
  await requireAnalytics('/admin/feedback');
  const p = mailLogInput.safeParse(raw);
  if (!p.success) return { ok: false, error: 'Nothing to log.' };
  try {
    await (await getFeedbackStore()).logMail(p.data.id, 'reply', p.data.via, p.data.subject);
  } catch (e) {
    logError('[feedback] mail log failed:', e instanceof Error ? e.message : '');
    return { ok: false, error: 'Copied, but I couldn’t log it.' };
  }
  revalidatePath(`/admin/feedback/${p.data.id}`);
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
