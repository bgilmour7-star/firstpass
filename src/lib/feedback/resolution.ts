import { resolutionEmail } from '../email/feedback-emails';
import type { Email } from '../email/layout';
import type { Feedback } from './schema';
import type { FeedbackStore } from './store';

// The one closing email (decision 0067), kept apart from the server action so its rules can be tested with a
// fake store and a fake sender. sendMail is the real Resend call in the app.
export type ClosingResult = 'sent' | 'none' | 'off' | 'failed' | 'no-address';

type Deps = { sendMail: (to: string, mail: Email, key: string) => Promise<boolean>; site: string };
type Store = Pick<FeedbackStore, 'claimResolutionEmail' | 'releaseResolutionEmail' | 'contact' | 'logMail'>;

const sentOn = (iso: string) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Vancouver', month: 'short', day: 'numeric' }).format(new Date(iso));

/** Only Done, Answered and Won't do email; only if she said OK; only once (the claim); a failed send gives the claim back. */
export async function sendClosingEmail(store: Store, item: Feedback, d: Deps): Promise<ClosingResult> {
  if (item.status !== 'done' && item.status !== 'answered' && item.status !== 'declined') return 'none';
  if (!item.replyOk) return 'off';
  if (!(await store.claimResolutionEmail(item.id))) return 'none';
  try {
    const contact = await store.contact(item.id).catch(() => null);
    if (!contact) {
      await store.releaseResolutionEmail(item.id);
      return 'no-address';
    }
    const mail = resolutionEmail({ firstName: contact.firstName, status: item.status, kind: item.kind, body: item.body, sentOn: sentOn(item.createdAt), note: item.coachNote, ticket: item.githubIssue, url: `${d.site}/feedback` });
    if (!(await d.sendMail(contact.email, mail, `feedback-resolved-${item.id}`))) {
      await store.releaseResolutionEmail(item.id);
      return 'failed';
    }
    await store.logMail(item.id, 'resolution', 'firstpass', mail.subject).catch(() => undefined);
    return 'sent';
  } catch (e) {
    await store.releaseResolutionEmail(item.id).catch(() => undefined);
    throw e;
  }
}
