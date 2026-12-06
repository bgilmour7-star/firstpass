import { NextResponse, type NextRequest } from 'next/server';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { checkinEmail } from '@/lib/email/checkin-email';
import { draftReadyEmail } from '@/lib/email/request-emails';
import { progressReminderEmail, progressReportEmail, progressScoringEmail } from '@/lib/email/progress-emails';
import { reminderInput, reportInput, scoringInput, type Due as ProgressDue, type ScoreRow } from '@/lib/progress/emails';
import { logError } from '@/lib/errors';

// Called every 10 minutes by the database's timer (pg_cron, see the checkin_emails migration).
// The timer's secret travels as a bearer token and is checked by the database itself, so this
// route holds no secret of its own and never sees a service key. Decision 0010.

export const dynamic = 'force-dynamic';

const SITE = process.env.SITE_URL ?? 'https://firstpass.coach';
const FROM = 'Firstpass <hello@firstpass.coach>';

type Due = { practice_id: string; user_id: string; email: string; team_name: string; practice_date: string; start_time: string; next_date: string | null; checked_in: string[]; /** Missing until the practice-type migration has run. */ practice_type?: string | null };

export async function POST(request: NextRequest) {
  const secret = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ?? '';
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const resendKey = process.env.RESEND_API_KEY;
  if (!secret) return NextResponse.json({ error: 'not allowed' }, { status: 401 });
  // Without a way to send, claim nothing: the emails stay due until the key is set.
  if (!url || !anonKey || !resendKey) return NextResponse.json({ error: 'email is not configured' }, { status: 503 });

  const db = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await db.rpc('claim_checkin_emails', { secret });
  if (error) {
    const denied = /not allowed/i.test(error.message);
    if (!denied) logError('[checkin-email] claiming failed: %s', error.message);
    return NextResponse.json({ error: denied ? 'not allowed' : 'claim failed' }, { status: denied ? 401 : 500 });
  }

  let sent = 0;
  let failed = 0;
  for (const d of (data ?? []) as Due[]) {
    const email = checkinEmail({
      teamName: d.team_name,
      practiceDate: d.practice_date,
      startTime: d.start_time,
      nextDate: d.next_date,
      checkedIn: d.checked_in ?? [],
      type: d.practice_type,
      checkinUrl: `${SITE}/plans/${d.practice_id}/check-in`,
      settingsUrl: `${SITE}/account#emails`,
    });
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { authorization: `Bearer ${resendKey}`, 'content-type': 'application/json', 'idempotency-key': `checkin-${d.practice_id}-${d.user_id}` },
      body: JSON.stringify({ from: FROM, to: [d.email], subject: email.subject, html: email.html, text: email.text, tags: [{ name: 'kind', value: 'checkin' }] }),
    }).catch(() => null);
    if (res?.ok) {
      sent++;
      continue;
    }
    failed++;
    logError('[checkin-email] sending failed: %s', res ? `${res.status} ${await res.text().catch(() => '')}` : 'network');
    // Hand it back so the next run tries again (until six hours after the practice).
    await db.rpc('release_checkin_email', { secret, practice: d.practice_id, coach: d.user_id });
  }

  // The same timer sends "Claude's draft is ready" for coaches' drill requests (decision 0018).
  const requests = await sendRequestEmails(db, secret, resendKey);
  // And the monthly team progress emails (decision 0030).
  const progress = await sendProgressEmails(db, secret, resendKey);
  return NextResponse.json({ sent, failed, requests, progress });
}

type RequestDue = { request_id: string; kind: 'new' | 'change'; to_email: string | null; requester_name: string | null; team_name: string; drill_id: string | null; drill_name: string | null; description: string };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function sendRequestEmails(db: SupabaseClient<any, 'public', any>, secret: string, resendKey: string) {
  const { data, error } = await db.rpc('claim_request_emails', { secret });
  // Before the drill requests SQL has run there's nothing to send.
  if (error) {
    if (!/claim_request_emails|does not exist|schema cache/i.test(error.message)) logError('[request-email] claiming failed: %s', error.message);
    return { sent: 0, failed: 0 };
  }
  let sent = 0;
  let failed = 0;
  for (const d of (data ?? []) as RequestDue[]) {
    if (!d.to_email) continue;
    const reviewUrl = d.kind === 'new' && d.drill_id ? `${SITE}/admin/drills/${d.drill_id}` : `${SITE}/admin/requests/${d.request_id}`;
    const email = draftReadyEmail({ kind: d.kind, requester: d.requester_name ?? 'A coach', teamName: d.team_name, drillName: d.drill_name, description: d.description, reviewUrl });
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { authorization: `Bearer ${resendKey}`, 'content-type': 'application/json', 'idempotency-key': `request-ready-${d.request_id}` },
      body: JSON.stringify({ from: FROM, to: [d.to_email], subject: email.subject, html: email.html, text: email.text, tags: [{ name: 'kind', value: 'drill-request-ready' }] }),
    }).catch(() => null);
    if (res?.ok) {
      sent++;
      continue;
    }
    failed++;
    logError('[request-email] sending failed: %s', res ? `${res.status} ${await res.text().catch(() => '')}` : 'network');
    await db.rpc('release_request_email', { secret, request: d.request_id });
  }
  return { sent, failed };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function sendProgressEmails(db: SupabaseClient<any, 'public', any>, secret: string, resendKey: string) {
  const { data, error } = await db.rpc('claim_progress_emails', { secret });
  // Before the progress emails SQL has run there's nothing to send.
  if (error) {
    if (!/claim_progress_emails|does not exist|schema cache/i.test(error.message)) logError('[progress-email] claiming failed: %s', error.message);
    return { sent: 0, failed: 0 };
  }
  let sent = 0;
  let failed = 0;
  const rounds = new Map<string, ScoreRow[] | null>();
  for (const d of (data ?? []) as ProgressDue[]) {
    if (!rounds.has(d.round_id)) {
      const r = await db.rpc('progress_email_scores', { secret, r: d.round_id });
      rounds.set(d.round_id, r.error ? null : ((r.data ?? []) as ScoreRow[]));
      if (r.error) logError('[progress-email] reading scores failed: %s', r.error.message);
    }
    const rows = rounds.get(d.round_id);
    // Couldn't read the round: hand the email back so the next run tries again.
    if (!rows) {
      failed++;
      await db.rpc('release_progress_email', { secret, r: d.round_id, coach: d.user_id, k: d.kind });
      continue;
    }
    const links = { site: SITE };
    const report = d.kind === 'report' ? reportInput(d, rows, links) : null;
    const email = d.kind === 'scoring' ? progressScoringEmail(scoringInput(d, rows, links)) : d.kind === 'reminder' ? progressReminderEmail(reminderInput(d, rows, links)) : report ? progressReportEmail(report) : null;
    if (!email) continue; // a report with no finished coach: nothing to say (the claim stays, so it isn't retried)
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { authorization: `Bearer ${resendKey}`, 'content-type': 'application/json', 'idempotency-key': `progress-${d.kind}-${d.round_id}-${d.user_id}` },
      body: JSON.stringify({ from: FROM, to: [d.email], subject: email.subject, html: email.html, text: email.text, tags: [{ name: 'kind', value: `progress-${d.kind}` }] }),
    }).catch(() => null);
    if (res?.ok) {
      sent++;
      continue;
    }
    failed++;
    logError('[progress-email] sending failed: %s', res ? `${res.status} ${await res.text().catch(() => '')}` : 'network');
    await db.rpc('release_progress_email', { secret, r: d.round_id, coach: d.user_id, k: d.kind });
  }
  return { sent, failed };
}
