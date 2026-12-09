#!/usr/bin/env tsx
/**
 * Coach feedback triage (decision 0067). The morning run reads new items, tags themes and drafts a reply for Brett.
 *
 *   npm run feedback -- new                       Items with no triage yet that aren't closed, as JSON (no email, no phone).
 *   npm run feedback -- themes                    Themes already in use, most used first, so new tags reuse words.
 *   npm run feedback -- triage <id> --themes "swap,not saving" --note "one line" --draft "reply text"
 *                                                 Save themes on the item and the note and draft beside it.
 *
 * It never sends, never changes a status and never touches the GitHub ticket. The draft is only a starting
 * point on the item's screen (Start from → Claude's draft). No draft is stored when the coach said not to email.
 *
 * Uses SUPABASE_SERVICE_ROLE_KEY (bypasses RLS) from .env.local or the environment. Without Supabase variables
 * it works on local mode's .local/feedback.json.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createClient } from '@supabase/supabase-js';
import { draftProblems, triageInput } from '../src/lib/feedback/triage';

const ROOT = process.cwd();
const FINAL = ['done', 'answered', 'declined'];

function loadEnv() {
  for (const f of ['.env.local', '.env']) {
    if (!existsSync(join(ROOT, f))) continue;
    for (const line of readFileSync(join(ROOT, f), 'utf8').split('\n')) {
      const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line);
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
    }
  }
}

function flags(args: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (let i = 0; i < args.length; i++) {
    if (!args[i].startsWith('--')) throw new Error(`Unexpected "${args[i]}". Put each value after its flag, in quotes.`);
    const name = args[i].slice(2);
    if (!['themes', 'note', 'draft'].includes(name)) throw new Error(`Unknown flag --${name}.`);
    const v = args[i + 1];
    if (v === undefined || v.startsWith('--')) throw new Error(`--${name} needs a value. A value can't start with "--".`);
    out[name] = v;
    i++;
  }
  return out;
}

type Item = { id: string; kind: string; body: string; pagePath: string; device: string; replyOk: boolean; status: string; themes: string[]; createdAt: string; coach: string | null; firstName: string | null; team: string | null };

function db() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return url && key ? createClient(url, key, { auth: { persistSession: false } }) : null;
}
const localFile = join(ROOT, '.local', 'feedback.json');
const localTriage = join(ROOT, '.local', 'feedback-triage.json');
const readJson = <T,>(f: string, fallback: T): T => (existsSync(f) ? (JSON.parse(readFileSync(f, 'utf8')) as T) : fallback);

async function list(): Promise<Item[]> {
  const c = db();
  if (!c) {
    const all = readJson<{ id: string; kind: string; body: string; pagePath: string; device: string; replyOk: boolean; status: string; themes: string[]; createdAt: string; teamName: string | null }[]>(localFile, []);
    const done = readJson<Record<string, unknown>>(localTriage, {});
    return all.filter((f) => !FINAL.includes(f.status) && !done[f.id]).map((f) => ({ ...f, team: f.teamName, coach: null, firstName: null }));
  }
  const [fb, tri, people] = await Promise.all([
    c.from('feedback').select('id, user_id, kind, body, page_path, device, reply_ok, status, themes, created_at, teams(name)').not('status', 'in', `(${FINAL.join(',')})`).order('created_at', { ascending: true }),
    c.from('feedback_triage').select('feedback_id'),
    c.from('research_people').select('user_id, code, first_name').not('user_id', 'is', null),
  ]);
  for (const r of [fb, tri, people]) if (r.error) throw new Error(r.error.message);
  const seen = new Set((tri.data ?? []).map((t: { feedback_id: string }) => t.feedback_id));
  const who = new Map((people.data ?? []).map((p: { user_id: string; code: string; first_name: string | null }) => [p.user_id, p]));
  type R = { id: string; user_id: string; kind: string; body: string; page_path: string; device: string; reply_ok: boolean; status: string; themes: string[] | null; created_at: string; teams: { name: string } | { name: string }[] | null };
  return ((fb.data ?? []) as unknown as R[]).filter((r) => !seen.has(r.id)).map((r) => {
    const p = who.get(r.user_id);
    const t = Array.isArray(r.teams) ? r.teams[0] : r.teams;
    return { id: r.id, kind: r.kind, body: r.body, pagePath: r.page_path, device: r.device, replyOk: r.reply_ok, status: r.status, themes: r.themes ?? [], createdAt: r.created_at, coach: p?.code ?? null, firstName: p?.first_name ?? null, team: t?.name ?? null };
  });
}

async function themes() {
  const c = db();
  const rows = c ? ((await c.from('feedback').select('themes')).data ?? []) as { themes: string[] | null }[] : readJson<{ themes: string[] }[]>(localFile, []);
  const n = new Map<string, number>();
  for (const r of rows) for (const t of r.themes ?? []) n.set(t, (n.get(t) ?? 0) + 1);
  const sorted = [...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  console.log(JSON.stringify(sorted.map(([theme, count]) => ({ theme, count })), null, 2));
}

async function triage(id: string, f: Record<string, string>) {
  const parsed = triageInput.safeParse({ id, themes: (f.themes ?? '').split(',').map((s) => s.trim()).filter(Boolean), note: f.note, draft: f.draft });
  if (!parsed.success) throw new Error(parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '));
  const t = parsed.data;
  if (t.draft) {
    const problems = draftProblems(t.draft);
    if (problems.length) throw new Error(`The draft ${problems.join(' and ')}. Fix it and run again.`);
  }
  const c = db();
  if (!c) {
    const all = readJson<{ id: string; themes: string[]; replyOk: boolean }[]>(localFile, []);
    const item = all.find((x) => x.id === id);
    if (!item) throw new Error('No such item.');
    if (!item.replyOk) t.draft = null;
    writeFileSync(localFile, JSON.stringify(all.map((x) => (x.id === id ? { ...x, themes: t.themes } : x)), null, 2));
    const tri = readJson<Record<string, unknown>>(localTriage, {});
    mkdirSync(join(ROOT, '.local'), { recursive: true });
    tri[id] = { note: t.note, draftReply: t.draft, triagedAt: new Date().toISOString() };
    writeFileSync(localTriage, JSON.stringify(tri, null, 2));
    console.log(`triaged ${id} (local mode)`);
    return;
  }
  const { data: item, error } = await c.from('feedback').select('id, reply_ok').eq('id', id).maybeSingle();
  if (error) throw new Error(error.message);
  if (!item) throw new Error('No such item.');
  if (!item.reply_ok) t.draft = null;
  const up = await c.from('feedback').update({ themes: t.themes }).eq('id', id);
  if (up.error) throw new Error(up.error.message);
  const ins = await c.from('feedback_triage').upsert({ feedback_id: id, note: t.note, draft_reply: t.draft, triaged_at: new Date().toISOString() });
  if (ins.error) throw new Error(ins.error.message);
  console.log(`triaged ${id}${item.reply_ok ? '' : ' (no draft: she asked not to be emailed)'}`);
}

async function main() {
  loadEnv();
  const [cmd, ...rest] = process.argv.slice(2);
  if (cmd === 'new') {
    const items = await list();
    console.log(JSON.stringify(items, null, 2));
    console.error(`${items.length} item${items.length === 1 ? '' : 's'} to triage`);
  } else if (cmd === 'themes') await themes();
  else if (cmd === 'triage' && rest[0] && !rest[0].startsWith('--')) await triage(rest[0], flags(rest.slice(1)));
  else {
    console.log('Usage: npm run feedback -- new | themes | triage <id> --themes "a,b" --note "…" --draft "…"');
    process.exit(cmd ? 1 : 0);
  }
}
main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
