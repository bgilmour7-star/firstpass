import 'server-only';
import { usingSupabase } from '../drills/store';
import type { Feedback, FeedbackInput } from './schema';

// The one seam for coach feedback (decision 0067). Supabase in production (RLS: a coach sees her own,
// Brett sees all); a JSON file in local mode. Nothing else talks to storage directly.
export interface FeedbackStore {
  /** A coach sends feedback. Throws 'feedback-limit' at 10 a day, 'feedback-migration-missing' before the SQL has run. */
  create(input: FeedbackInput, at: { userId: string; teamId: string | null; appVersion: string }): Promise<Feedback>;
  /** This coach's own items, newest first. */
  mine(userId: string): Promise<Feedback[]>;
}

export async function getFeedbackStore(): Promise<FeedbackStore> {
  if (usingSupabase()) {
    const { SupabaseFeedbackStore } = await import('./store-supabase');
    return new SupabaseFeedbackStore();
  }
  const { LocalFeedbackStore } = await import('./store-local');
  return new LocalFeedbackStore();
}
