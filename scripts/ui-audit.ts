#!/usr/bin/env tsx
/**
 * UI audit: where the app hand-writes a control that should come from src/components/ui/ (decisions 0060, 0072).
 *
 *   npm run ui:audit            per-section and per-file counts
 *   npm run ui:audit -- --json  the same as JSON (for the migration PRs to quote)
 *   npm run ui:audit -- --check fail when a file has more filled-button class strings than scripts/ui-audit-baseline.json allows
 *                               (a ratchet: the baseline lists what is left, all of it badges, demos and marketing CTAs; it only goes down)
 *
 * Counts, outside src/components/ui/:
 *   outline    a class string that looks like an outline pill button (border, rounded-full, hover fill); chips and groups that match are baselined too
 *   text       a hand-written text or quiet button (low-key link-like action with a min height)
 *   filled     a class string that looks like a filled button (accent background with light text, or fp-btn)
 *   rawButton  a bare <button element (a Button, Chip, Tabs or Segmented may be the right replacement)
 *   rawTab     aria-current / role="tab" hand-written (Tabs should render these)
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const root = join(__dirname, '..', 'src');
const PATTERNS: Record<string, RegExp> = {
  outline: /rounded-full[^"'`]*border border-border-[12]00[^"'`]*hover:bg-surface|border border-border-[12]00[^"'`]*rounded-full[^"'`]*hover:bg-surface/g,
  text: /min-h-(?:9|10|11) [^"'`]*(?:text-rink-100 hover:(?:underline|bg-surface)|text-ink-200 hover:(?:text-ink-100|bg-surface))|(?:text-rink-100|text-ink-200) [^"'`]*hover:underline[^"'`]*min-h-(?:9|10|11)/g,
  filled: /bg-rink-100[^"'`]*text-surface-100|text-surface-100[^"'`]*bg-rink-100|fp-btn/g,
  rawButton: /<button\b/g,
  rawTab: /role="tab"|aria-current=\{?["'`(]/g,
};

function* files(dir: string): Generator<string> {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) yield* files(p);
    else if (/\.tsx$/.test(name)) yield p;
  }
}

const section = (rel: string) => {
  const parts = rel.split('/');
  if (parts[0] === 'app') return parts[1]?.startsWith('(') ? parts[1] + '/' + (parts[2] ?? '') : (parts[1] ?? 'app');
  return parts[0] + '/' + (parts[1] ?? '');
};

const rows: { file: string; section: string; filled: number; outline: number; text: number; rawButton: number; rawTab: number }[] = [];
for (const f of files(root)) {
  const rel = relative(root, f).split('\\').join('/');
  if (rel.startsWith('components/ui/')) continue;
  const src = readFileSync(f, 'utf8');
  const n = (re: RegExp) => (src.match(re) ?? []).length;
  const row = { file: rel, section: section(rel), filled: n(PATTERNS.filled), outline: n(PATTERNS.outline), text: n(PATTERNS.text), rawButton: n(PATTERNS.rawButton), rawTab: n(PATTERNS.rawTab) };
  if (row.filled + row.outline + row.text + row.rawButton + row.rawTab > 0) rows.push(row);
}

if (process.argv.includes('--check')) {
  const file = join(__dirname, 'ui-audit-baseline.json');
  const allowed: Record<string, { filled?: number; outline?: number; text?: number }> = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {};
  const bad = rows.filter((r) => r.filled > (allowed[r.file]?.filled ?? 0) || r.outline > (allowed[r.file]?.outline ?? 0) || r.text > (allowed[r.file]?.text ?? 0));
  for (const r of bad)
    console.error(`${r.file}: ${r.filled} filled, ${r.outline} outline and ${r.text} text hand-written button class string(s); ${allowed[r.file]?.filled ?? 0}, ${allowed[r.file]?.outline ?? 0} and ${allowed[r.file]?.text ?? 0} allowed. Use Button, LinkButton or buttonClass from src/components/ui (decision 0072), or add a variant to registry.ts.`);
  if (bad.length) process.exit(1);
  console.log('ui audit: no new hand-written filled, outline or text buttons');
} else if (process.argv.includes('--json')) {
  console.log(JSON.stringify(rows, null, 2));
} else {
  const by = new Map<string, { filled: number; outline: number; text: number; rawButton: number; rawTab: number; files: number }>();
  for (const r of rows) {
    const s = by.get(r.section) ?? { filled: 0, outline: 0, text: 0, rawButton: 0, rawTab: 0, files: 0 };
    s.filled += r.filled;
    s.outline += r.outline;
    s.text += r.text;
    s.rawButton += r.rawButton;
    s.rawTab += r.rawTab;
    s.files += 1;
    by.set(r.section, s);
  }
  console.log('section'.padEnd(34), 'files filled outline text rawButton rawTab');
  for (const [k, v] of [...by].sort((a, b) => b[1].filled + b[1].rawButton - (a[1].filled + a[1].rawButton)))
    console.log(k.padEnd(34), String(v.files).padStart(5), String(v.filled).padStart(6), String(v.outline).padStart(7), String(v.text).padStart(5), String(v.rawButton).padStart(9), String(v.rawTab).padStart(6));
  const t = rows.reduce((a, r) => ({ filled: a.filled + r.filled, outline: a.outline + r.outline, text: a.text + r.text, rawButton: a.rawButton + r.rawButton, rawTab: a.rawTab + r.rawTab }), { filled: 0, outline: 0, text: 0, rawButton: 0, rawTab: 0 });
  console.log('\nTotal'.padEnd(35), String(rows.length).padStart(4), String(t.filled).padStart(6), String(t.outline).padStart(7), String(t.text).padStart(5), String(t.rawButton).padStart(9), String(t.rawTab).padStart(6));
}
