import 'server-only';
import { supabaseServer } from '../supabase/server';
import type { Feedback, FeedbackInput } from './schema';
import type { FeedbackStore } from './store';

// Every query runs as the signed-in user: a coach reads her own rows, Brett all of them (RLS).

type Row = {
  id: string;
  user_id: string;
  team_id: string | null;
  kind: Feedback['kind'];
  body: string;
  page_path: string;
  device: string;
  app_version: string;
  reply_ok: boolean;
  status: Feedback['status'];
  coach_note: string | null;
  themes: string[] | null;
  github_issue: number | null;
  created_at: string;
  resolved_at: string | null;
};
const COLS = 'id, user_id, team_id, kind, body, page_path, device, app_version, reply_ok, status, coach_note, themes, github_issue, created_at, resolved_at';

const toFeedback = (r: Row): Feedback => ({
  id: r.id,
  userId: r.user_id,
  teamId: r.team_id,
  kind: r.kind,
  body: r.body,
  pagePath: r.page_path,
  device: r.device,
  appVersion: r.app_version,
  replyOk: r.reply_ok,
  status: r.status,
  coachNote: r.coach_note,
  themes: r.themes ?? [],
  githubIssue: r.github_issue,
  createdAt: r.created_at,
  resolvedAt: r.resolved_at,
});

// Before the SQL has run, the table doesn't exist: lists are empty and sending explains it.
const missing = (e: { code?: string; message?: string } | null) =>
  !!e && (e.code === '42P01' || e.code === 'PGRST205' || (/feedback/.test(e.message ?? '') && /does not exist|schema cache/.test(e.message ?? '')));

export class SupabaseFeedbackStore implements FeedbackStore {
  async create(input: FeedbackInput, at: { userId: string; teamId: string | null; appVersion: string }) {
    const db = await supabaseServer();
    const { data, error } = await db
      .from('feedback')
      .insert({ user_id: at.userId, team_id: at.teamId, kind: input.kind, body: input.body, page_path: input.pagePath, device: input.device, app_version: at.appVersion, reply_ok: input.replyOk })
      .select(COLS)
      .single();
    if (missing(error)) throw new Error('feedback-migration-missing');
    // The insert policy refuses the 11th in a day (and nothing else a coach can trigger).
    if (error?.code === '42501') throw new Error('feedback-limit');
    if (error || !data) throw new Error(error?.message ?? 'feedback insert failed');
    return toFeedback(data as Row);
  }
  async mine(userId: string) {
    const db = await supabaseServer();
    const { data, error } = await db.from('feedback').select(COLS).eq('user_id', userId).order('created_at', { ascending: false }).limit(100);
    if (missing(error)) return [];
    if (error) throw new Error(error.message);
    return ((data ?? []) as Row[]).map(toFeedback);
  }
}
