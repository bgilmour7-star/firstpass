#!/usr/bin/env tsx
/**
 * Drill library CLI for admins and Claude.
 *
 *   npm run drills -- validate              check every file in content/drills against the schema
 *   npm run drills -- preview <id>          render the drill's diagrams to .local/preview/<id>.html
 *   npm run drills -- requests              list open diagram change requests (needs Supabase)
 *   npm run drills -- pull [id]             copy drills from Supabase into content/drills
 *   npm run drills -- push <id>             copy content/drills/<id>.json up to Supabase
 *   npm run drills -- resolve <requestId> "what changed"
 *   npm run drills -- seed [--force]        insert drills that aren't in Supabase yet (--force overwrites content)
 *   npm run drills -- asks                  list coaches' drill requests waiting for a draft (decision 0018)
 *   npm run drills -- drafted <requestId> <drillId> "note"   after push of a new drill (In review): link it, mark the request drafted
 *   npm run drills -- redraw <requestId>           a change sent back with feedback: write its earlier proposal to content/drills to start from
 *   npm run drills -- propose <requestId> "note"   store content/drills/<drillId>.json as the proposed change (the live drill is untouched)
 *   npm run drills -- cant <requestId> "why"       mark a request drafted with only a note, for the reviewer to decline
 *   npm run drills -- coverage [age]        drills per skill topic for an age (default U7), live and in review. Markdown to stdout.
 *   npm run drills -- topics                list drills with no topic tags and the topic a Hockey Canada code suggests
 *   npm run drills -- public                check every drill named on a public page is live and matches its file (decisions 0038, 0042); run before merging a public-page change
 *
 * Supabase commands use SUPABASE_SERVICE_ROLE_KEY, which bypasses RLS. Keep it in .env.local
 * or the environment, never in the repo or the browser.
 *
 * Diagram loop: `requests` → `pull <id>` → edit content/drills/<id>.json → `preview <id>` and look →
 * `push <id>` → `resolve <requestId> "..."`. Status in Supabase is never changed by push; reviewers own it.
 *
 * Drill requests loop (skill: drill-requests): `asks` → draft → `push <newId>` + `drafted <req> <newId>`, or `propose` for a change.
 */
import { readFileSync, writeFileSync, readdirSync, mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { createClient } from '@supabase/supabase-js';
import { drillSchema, type Drill } from '../src/lib/drills/schema';
import { tagProblems } from '../src/lib/skills/tags';
import { coverageMarkdown, proposeTopics } from '../src/lib/skills/coverage';
import { PUBLIC_DRILLS, allPublicDrillIds } from '../src/lib/content/public-drills';
import { firstpass } from '../src/lib/ds/bundle.mjs';

const ROOT = join(__dirname, '..');
const CONTENT = join(ROOT, 'content', 'drills');

function loadEnv() {
  for (const f of ['.env.local', '.env']) {
    const p = join(ROOT, f);
    if (!existsSync(p)) continue;
    for (const line of readFileSync(p, 'utf8').split('\n')) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
    }
  }
}

function admin() {
  loadEnv();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error('Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (see docs/setup.md).');
  return createClient(url, key, { auth: { persistSession: false } });
}

function readLocal(id: string): Drill {
  return drillSchema.parse(JSON.parse(readFileSync(join(CONTENT, `${id}.json`), 'utf8')));
}
function writeLocal(d: Drill) {
  writeFileSync(join(CONTENT, `${d.id}.json`), JSON.stringify(d, null, 2) + '\n');
}
function localIds() {
  return readdirSync(CONTENT).filter((f) => f.endsWith('.json')).map((f) => f.replace(/\.json$/, '')).sort();
}
function toRow(d: Drill) {
  const { id, status, ...content } = d;
  return { id, status, content: { ...content, id } };
}

const commands: Record<string, (args: string[]) => Promise<void> | void> = {
  /** Public pages use live drills only (decision 0038). Fails if any drill they name isn't live. */
  async public() {
    const ids = allPublicDrillIds();
    const { data, error } = await admin().from('drills').select('id, status, content').in('id', ids);
    if (error) throw error;
    const rows = new Map((data ?? []).map((r) => [r.id as string, r as { status: string; content: Record<string, unknown> }]));
    // Key order doesn't matter, and the repo file's status isn't part of the drill.
    const canon = (v: unknown): unknown => (Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, canon((v as Record<string, unknown>)[k])])) : v);
    const withoutStatus = (d: Record<string, unknown>) => Object.fromEntries(Object.entries(d).filter(([k]) => k !== 'status'));
    let bad = 0;
    for (const id of ids) {
      const row = rows.get(id);
      const s = row?.status ?? 'missing';
      const pages = Object.entries(PUBLIC_DRILLS).filter(([, v]) => v.includes(id)).map(([k]) => k).join(', ');
      // Public pages are built from content/drills, so the file has to match the live drill (times, names, diagram).
      const path = join(CONTENT, `${id}.json`);
      if (!existsSync(path)) {
        bad++;
        console.log(`FAIL  ${id}: no content/drills/${id}.json (on ${pages}). Pull it: npm run drills -- pull ${id}`);
        continue;
      }
      const file = withoutStatus(JSON.parse(readFileSync(path, 'utf8')));
      const same = row && JSON.stringify(canon(file)) === JSON.stringify(canon(withoutStatus(row.content)));
      if (s === 'live' && same) console.log(`ok    ${id}`);
      else {
        bad++;
        console.log(s !== 'live' ? `FAIL  ${id} is ${s} (on ${pages})` : `FAIL  ${id}: content/drills/${id}.json differs from the live drill (on ${pages}). Pull it: npm run drills -- pull ${id}`);
      }
    }
    if (bad) process.exit(1);
  },
  topics() {
    // Drills with no topic tags, with the topic a Hockey Canada code suggests. For an admin to confirm, never applied.
    for (const d of localIds().map(readLocal).filter((x) => !x.topics.length)) {
      const p = proposeTopics(d);
      console.log(`${d.status.padEnd(9)} ${d.id}: ${p.topics.length ? p.topics.join(', ') : `no code; Main area ${p.areas.join(', ') || 'none'}`}`);
    }
  },
  coverage([age]) {
    console.log(coverageMarkdown(localIds().map(readLocal), age ?? 'U7'));
  },
  validate() {
    let bad = 0;
    for (const id of localIds()) {
      const r = drillSchema.safeParse(JSON.parse(readFileSync(join(CONTENT, `${id}.json`), 'utf8')));
      if (r.success) {
        const tp = tagProblems(r.data);
        if (tp.errors.length) {
          bad++;
          console.log(`FAIL  ${id}`);
          for (const e of tp.errors) console.log(`      topics: ${e}`);
        } else {
          console.log(`ok    ${id}`);
          for (const w of tp.warnings) console.log(`      warn: ${w}`);
        }
      } else {
        bad++;
        console.log(`FAIL  ${id}`);
        for (const i of r.error.issues) console.log(`      ${i.path.join('.')}: ${i.message}`);
      }
    }
    if (bad) process.exit(1);
  },

  preview([id]) {
    if (!id) throw new Error('Usage: preview <id>');
    const d = readLocal(id);
    const RD = firstpass.RinkDiagram;
    const css = readFileSync(join(ROOT, 'src/styles/tokens.css'), 'utf8') + readFileSync(join(ROOT, 'src/styles/ds-bundle.css'), 'utf8');
    const block = (title: string, spec: object) => `<figure><figcaption>${title}</figcaption>${RD.render({ ...spec, title })}</figure>`;
    const steps = RD.steps(d.diagram) as { step: number }[];
    const figs = [block(`${d.funName} · All`, d.diagram), ...steps.map((s) => block(`Step ${s.step}`, { ...d.diagram, activeStep: s.step }))];
    if (d.levels.length) d.levels.forEach((l, i) => figs.push(block(`Level ${i + 2} · ${l.name} · adds: ${l.adds}`, l.diagram)));
    const html = `<!doctype html><meta charset="utf-8"><title>${d.funName}</title><style>${css}
body{font-family:system-ui;margin:24px;background:#fff}main{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:24px}figure{margin:0}figcaption{font-weight:600;margin-bottom:6px}svg{width:100%;height:auto}</style><main>${figs.join('')}</main>`;
    mkdirSync(join(ROOT, '.local', 'preview'), { recursive: true });
    const out = join(ROOT, '.local', 'preview', `${id}.html`);
    writeFileSync(out, html);
    console.log(out);
  },

  async requests() {
    const db = admin();
    const { data, error } = await db.from('diagram_requests').select('id, drill_id, note, created_at').is('resolved_at', null).order('created_at');
    if (error) throw error;
    if (!data.length) return console.log('No open diagram requests.');
    for (const r of data) console.log(`${r.id}  ${r.drill_id}  ${r.created_at}\n    ${r.note}\n`);
  },

  async pull([id]) {
    const db = admin();
    let q = db.from('drills').select('id, status, content');
    if (id) q = q.eq('id', id);
    const { data, error } = await q;
    if (error) throw error;
    for (const r of data) {
      writeLocal(drillSchema.parse({ ...r.content, id: r.id, status: r.status }));
      console.log(`pulled ${r.id}`);
    }
  },

  async push([id]) {
    if (!id) throw new Error('Usage: push <id>');
    const db = admin();
    const d = readLocal(id);
    const { data: existing } = await db.from('drills').select('status').eq('id', id).maybeSingle();
    const row = toRow(d);
    const { error } = existing
      ? await db.from('drills').update({ content: row.content, updated_at: new Date().toISOString() }).eq('id', id)
      : await db.from('drills').insert(row);
    if (error) throw error;
    console.log(`${existing ? 'updated' : 'inserted'} ${id}${existing ? ` (status stays ${existing.status})` : ''}`);
  },

  async resolve([requestId, ...rest]) {
    const resolution = rest.join(' ').trim();
    if (!requestId || !resolution) throw new Error('Usage: resolve <requestId> "what changed"');
    const db = admin();
    const { error } = await db.from('diagram_requests').update({ resolved_at: new Date().toISOString(), resolution }).eq('id', requestId);
    if (error) throw error;
    console.log(`resolved ${requestId}`);
  },

  async asks() {
    const db = admin();
    const { data, error } = await db
      .from('drill_requests')
      .select('id, kind, drill_id, answers, description, link, links, requester_name, feedback, proposed, created_at, teams(name)')
      .eq('state', 'sent')
      .order('created_at');
    if (error) throw error;
    if (!data.length) return console.log('No drill requests waiting.');
    // A change sent back with feedback (decision 0055) shows the notes; its earlier proposal is the starting point.
    for (const { proposed, ...r } of data) console.log(JSON.stringify({ ...r, redraw: Array.isArray(r.feedback) && r.feedback.length > 0, hasProposal: Boolean(proposed) }, null, 2));
  },

  async drafted([requestId, drillId, ...rest]) {
    if (!requestId || !drillId) throw new Error('Usage: drafted <requestId> <drillId> "note"  (after push; the drill must be In review)');
    const db = admin();
    const { data: r, error } = await db.from('drill_requests').select('kind, state').eq('id', requestId).single();
    if (error) throw error;
    if (r.kind !== 'new' || r.state !== 'sent') throw new Error(`Request is ${r.kind}/${r.state}, not a waiting new-drill request.`);
    const { data: d } = await db.from('drills').select('status').eq('id', drillId).maybeSingle();
    if (!d) throw new Error(`Push ${drillId} first.`);
    if (d.status !== 'in_review') throw new Error(`${drillId} is ${d.status}; a requested drill goes in as in_review.`);
    const { error: e } = await db
      .from('drill_requests')
      .update({ state: 'drafted', drill_id: drillId, drafted_at: new Date().toISOString(), claude_note: rest.join(' ').trim() || null })
      .eq('id', requestId);
    if (e) throw e;
    console.log(`drafted ${requestId} → ${drillId}`);
  },

  /** A change sent back with feedback (decision 0055): put the earlier proposal in content/drills to redraw from. */
  async redraw([requestId]) {
    if (!requestId) throw new Error('Usage: redraw <requestId>');
    const db = admin();
    const { data: r, error } = await db.from('drill_requests').select('kind, state, drill_id, proposed, feedback').eq('id', requestId).single();
    if (error) throw error;
    if (r.kind !== 'change' || r.state !== 'sent' || !r.drill_id || !r.proposed) throw new Error(`Request is ${r.kind}/${r.state}${r.proposed ? '' : ' with no proposal'}, not a change sent back to redraw.`);
    const { data: live } = await db.from('drills').select('status').eq('id', r.drill_id).single();
    writeLocal(drillSchema.parse({ ...r.proposed, id: r.drill_id, status: live?.status ?? 'live' }));
    console.log(`content/drills/${r.drill_id}.json is now the earlier proposal. Feedback, oldest first:`);
    for (const f of (r.feedback as { text: string; at: string }[]) ?? []) console.log(`- ${f.at}: ${f.text}`);
  },

  async propose([requestId, ...rest]) {
    if (!requestId) throw new Error('Usage: propose <requestId> "note"');
    const db = admin();
    const { data: r, error } = await db.from('drill_requests').select('kind, state, drill_id').eq('id', requestId).single();
    if (error) throw error;
    if (r.kind !== 'change' || r.state !== 'sent' || !r.drill_id) throw new Error(`Request is ${r.kind}/${r.state}, not a waiting change request.`);
    const d = readLocal(r.drill_id);
    const { error: e } = await db
      .from('drill_requests')
      .update({ state: 'drafted', proposed: { ...d, id: r.drill_id }, drafted_at: new Date().toISOString(), claude_note: rest.join(' ').trim() || null })
      .eq('id', requestId);
    if (e) throw e;
    console.log(`proposed a change to ${r.drill_id} for ${requestId}. Now run: npm run drills -- pull ${r.drill_id}  (puts the live version back in content/drills)`);
  },

  async cant([requestId, ...rest]) {
    const why = rest.join(' ').trim();
    if (!requestId || !why) throw new Error('Usage: cant <requestId> "why"');
    const db = admin();
    const { error } = await db.from('drill_requests').update({ state: 'drafted', drafted_at: new Date().toISOString(), claude_note: why }).eq('id', requestId).eq('state', 'sent');
    if (error) throw error;
    console.log(`noted ${requestId} for the reviewer`);
  },

  async seed(args) {
    const force = args.includes('--force');
    const db = admin();
    const { data: rows, error } = await db.from('drills').select('id');
    if (error) throw error;
    const have = new Set(rows.map((r) => r.id));
    for (const id of localIds()) {
      const d = readLocal(id);
      if (!have.has(id)) {
        const { error: e } = await db.from('drills').insert(toRow(d));
        if (e) throw e;
        console.log(`inserted ${id}`);
      } else if (force) {
        const { error: e } = await db.from('drills').update({ content: toRow(d).content }).eq('id', id);
        if (e) throw e;
        console.log(`overwrote ${id}`);
      } else console.log(`skipped  ${id} (already in Supabase)`);
    }
  },
};

const [cmd, ...args] = process.argv.slice(2);
const run = commands[cmd];
if (!run) {
  console.log(`Commands: ${Object.keys(commands).join(', ')}`);
  process.exit(1);
}
Promise.resolve(run(args)).catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
