import 'server-only';
import { usingSupabase } from '../drills/store';
import type { Feedback, FeedbackInput, MailEntry, Status } from './schema';
import type { Triage } from './triage';

// The one seam for coach feedback (decision 0067). Supabase in production (RLS: a coach sees her own,
// Brett sees all); a JSON file in local mode. Nothing else talks to storage directly.
export interface FeedbackStore {
  /** A coach sends feedback. Throws 'feedback-limit' at 10 a day, 'feedback-migration-missing' before the SQL has run. */
  create(input: FeedbackInput, at: { userId: string; teamId: string | null; appVersion: string }): Promise<Feedback>;
  /** This coach's own items, newest first. */
  mine(userId: string): Promise<Feedback[]>;
  /** Admin (Brett): every item, newest first, with the team's name. */
  all(): Promise<Feedback[]>;
  get(id: string): Promise<Feedback | null>;
  /** Admin: set the status and the note for the coach. Done, Answered and Won't do stamp resolved_at; going back clears it. */
  setStatus(id: string, status: Status, note: string | null): Promise<void>;
  /** Admin: remember the GitHub ticket number. A new item becomes Triaged. Returns false if it already had a ticket. */
  setGithubIssue(id: string, issue: number): Promise<boolean>;
  /** Admin: the coach's email and first name, looked up only to send. Null in local mode or before the email SQL has run. */
  contact(id: string): Promise<{ email: string; firstName: string | null } | null>;
  /** Admin: true for the one call that gets to send the closing email; later calls get false. */
  claimResolutionEmail(id: string): Promise<boolean>;
  /** Admin: give the claim back when the send failed, so closing again tries again. */
  releaseResolutionEmail(id: string): Promise<void>;
  /** Admin: note that something went to the coach (subject and how, never the address or the text). */
  logMail(id: string, kind: MailEntry['kind'], via: MailEntry['via'], subject: string): Promise<void>;
  mail(id: string): Promise<MailEntry[]>;
  /** Admin: the morning run's note and drafted reply for this item, if it has been through triage. */
  triage(id: string): Promise<Triage | null>;
  /** A coach adds the picture of her screen to the item she just sent. False if it couldn't be saved; the item stays. */
  attachScreenshot(id: string, userId: string, bytes: Uint8Array): Promise<boolean>;
  /** Admin: a short-lived link (or, in local mode, an inline image) to the picture, or null if there isn't one. */
  screenshotUrl(id: string): Promise<string | null>;
  newCount(): Promise<number>;
}

export async function getFeedbackStore(): Promise<FeedbackStore> {
  if (usingSupabase()) {
    const { SupabaseFeedbackStore } = await import('./store-supabase');
    return new SupabaseFeedbackStore();
  }
  const { LocalFeedbackStore } = await import('./store-local');
  return new LocalFeedbackStore();
}
