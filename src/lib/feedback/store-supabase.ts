import 'server-only';
import { supabaseServer } from '../supabase/server';
import { nextResolvedAt, type Feedback, type FeedbackInput, type Status } from './schema';
import type { FeedbackStore } from './store';
import type { MailEntry } from './schema';
import type { Triage } from './triage';
import { screenshotPath } from './screenshot';

const BUCKET = 'feedback-screenshots';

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
  resolution_emailed_at: string | null;
  teams?: { name: string } | null;
};
const COLS = 'id, user_id, team_id, kind, body, page_path, device, app_version, reply_ok, status, coach_note, themes, github_issue, created_at, resolved_at, resolution_emailed_at';
const ADMIN_COLS = `${COLS}, teams(name)`;

const toFeedback = (r: Row): Feedback => ({
  id: r.id,
  userId: r.user_id,
  teamId: r.team_id,
  teamName: r.teams?.name ?? null,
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
  resolutionEmailedAt: r.resolution_emailed_at,
});

// Before the SQL has run, the table doesn't exist: lists are empty and sending explains it.
const missing = (e: { code?: string; message?: string } | null) =>
  !!e && (e.code === '42P01' || e.code === 'PGRST205' || (/feedback/.test(e.message ?? '') && /does not exist|schema cache/.test(e.message ?? '')));

// The email migration may not have run yet: no contact, no log, and the screen says so instead of failing.
const missingFn = (e: { code?: string; message?: string } | null) => !!e && (e.code === 'PGRST202' || e.code === '42883' || /feedback_coach_contact/.test(e.message ?? ''));
const missingTriage = (e: { code?: string; message?: string } | null) => !!e && (e.code === '42P01' || e.code === 'PGRST205' || /feedback_triage/.test(e.message ?? ''));
const missingMail = (e: { code?: string; message?: string } | null) => !!e && (e.code === '42P01' || e.code === 'PGRST205' || /feedback_mail/.test(e.message ?? ''));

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
  async all() {
    const { data, error } = await (await supabaseServer()).from('feedback').select(ADMIN_COLS).order('created_at', { ascending: false }).limit(500);
    if (missing(error)) return [];
    if (error) throw new Error(error.message);
    return ((data ?? []) as unknown as Row[]).map(toFeedback);
  }
  async get(id: string) {
    const { data, error } = await (await supabaseServer()).from('feedback').select(ADMIN_COLS).eq('id', id).maybeSingle();
    if (missing(error)) return null;
    if (error) throw new Error(error.message);
    return data ? toFeedback(data as unknown as Row) : null;
  }
  async setStatus(id: string, status: Status, note: string | null) {
    const db = await supabaseServer();
    const { data: cur } = await db.from('feedback').select('resolved_at').eq('id', id).maybeSingle();
    const { error } = await db
      .from('feedback')
      .update({ status, coach_note: note, resolved_at: nextResolvedAt(status, (cur as { resolved_at: string | null } | null)?.resolved_at ?? null, new Date().toISOString()) })
      .eq('id', id);
    if (error) throw new Error(error.message);
  }
  async setGithubIssue(id: string, issue: number) {
    const db = await supabaseServer();
    // Only when it has no ticket yet, so a double click can't attach a second one.
    const { data, error } = await db.from('feedback').update({ github_issue: issue }).eq('id', id).is('github_issue', null).select('id');
    if (error) throw new Error(error.message);
    if (!data?.length) return false;
    await db.from('feedback').update({ status: 'triaged' }).eq('id', id).eq('status', 'new');
    return true;
  }
  async newCount() {
    const { count, error } = await (await supabaseServer()).from('feedback').select('id', { count: 'exact', head: true }).eq('status', 'new');
    if (missing(error)) return 0;
    if (error) throw new Error(error.message);
    return count ?? 0;
  }
  async contact(id: string) {
    const { data, error } = await (await supabaseServer()).rpc('feedback_coach_contact', { f: id });
    if (missingFn(error)) return null;
    if (error) throw new Error(error.message);
    const r = (data as { email: string | null; first_name: string | null }[] | null)?.[0];
    return r?.email ? { email: r.email, firstName: r.first_name } : null;
  }
  async claimResolutionEmail(id: string) {
    // One closing email per item: only the call that finds resolution_emailed_at empty gets to send.
    const { data, error } = await (await supabaseServer()).from('feedback').update({ resolution_emailed_at: new Date().toISOString() }).eq('id', id).is('resolution_emailed_at', null).select('id');
    if (error) throw new Error(error.message);
    return !!data?.length;
  }
  async releaseResolutionEmail(id: string) {
    await (await supabaseServer()).from('feedback').update({ resolution_emailed_at: null }).eq('id', id);
  }
  async logMail(id: string, kind: MailEntry['kind'], via: MailEntry['via'], subject: string) {
    const { error } = await (await supabaseServer()).from('feedback_mail').insert({ feedback_id: id, kind, via, subject: subject.slice(0, 200) });
    if (error && !missingMail(error)) throw new Error(error.message);
  }
  async mail(id: string) {
    const { data, error } = await (await supabaseServer()).from('feedback_mail').select('id, kind, via, subject, created_at').eq('feedback_id', id).order('created_at', { ascending: true });
    if (missingMail(error)) return [];
    if (error) throw new Error(error.message);
    return ((data ?? []) as { id: string; kind: MailEntry['kind']; via: MailEntry['via']; subject: string; created_at: string }[]).map((r) => ({ id: r.id, kind: r.kind, via: r.via, subject: r.subject, createdAt: r.created_at }));
  }
  async triage(id: string): Promise<Triage | null> {
    const { data, error } = await (await supabaseServer()).from('feedback_triage').select('note, draft_reply, triaged_at').eq('feedback_id', id).maybeSingle();
    if (missingTriage(error)) return null;
    if (error) throw new Error(error.message);
    const r = data as { note: string | null; draft_reply: string | null; triaged_at: string } | null;
    return r ? { note: r.note, draftReply: r.draft_reply, triagedAt: r.triaged_at } : null;
  }
  async attachScreenshot(id: string, userId: string, bytes: Uint8Array) {
    const db = await supabaseServer();
    const path = screenshotPath(userId, id);
    const up = await db.storage.from(BUCKET).upload(path, bytes, { contentType: 'image/jpeg', upsert: false });
    if (up.error) return false;
    const { data, error } = await db.rpc('feedback_attach_screenshot', { fid: id, p: path });
    if (error || data !== true) {
      // The file stays in her folder with no item pointing at it: a coach can't delete, so Brett clears it from the bucket.
      return false;
    }
    return true;
  }
  async screenshotUrl(id: string) {
    const db = await supabaseServer();
    const { data, error } = await db.from('feedback').select('screenshot_path').eq('id', id).maybeSingle();
    const path = (data as { screenshot_path: string | null } | null)?.screenshot_path;
    if (error || !path) return null;
    const signed = await db.storage.from(BUCKET).createSignedUrl(path, 600);
    return signed.data?.signedUrl ?? null;
  }
}
