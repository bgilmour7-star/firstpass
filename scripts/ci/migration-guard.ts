// CI guard for migrations. Fails a PR that adds or edits a migration which drops a table,
// column, schema or type, truncates, deletes rows, changes a column type, edits or deletes a
// migration that already exists, or runs dynamic SQL (execute), unless the PR carries the `destructive-ok` label.
// Usage: BASE_SHA=<sha> [DESTRUCTIVE_OK=true] npx tsx scripts/ci/migration-guard.ts
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { findDestructive } from './migration-guard-lib';

const base = process.env.BASE_SHA ?? '';
const allowed = process.env.DESTRUCTIVE_OK === 'true';
if (!base || /^0+$/.test(base)) {
  console.log('No base commit; nothing to compare.');
  process.exit(0);
}

const out = execFileSync(
  'git',
  ['diff', '--name-status', '--no-renames', '--diff-filter=ADM', `${base}...HEAD`, '--', 'supabase/migrations/*.sql'],
  { encoding: 'utf8' },
);
const changes = out.split('\n').filter(Boolean).map((l) => l.split('\t') as [string, string]);
if (changes.length === 0) {
  console.log('No new or changed migrations.');
  process.exit(0);
}

const problems: string[] = [];
for (const [status, file] of changes) {
  if (status === 'D') {
    problems.push(`${file}: deletes a migration file (history is never rewritten)`);
    continue;
  }
  if (status === 'M') problems.push(`${file}: edits a migration that already exists (migrations are never edited once applied; add a new one)`);
  for (const f of findDestructive(readFileSync(file, 'utf8'))) problems.push(`${file}: ${f}`);
}

if (problems.length === 0) {
  console.log(`Checked ${changes.length} migration(s): nothing destructive.`);
} else if (allowed) {
  console.log('::notice::destructive-ok label is on this PR. Allowed:');
  for (const p of problems) console.log(`  ${p}`);
} else {
  for (const p of problems) console.log(`::error::${p}`);
  console.log('\nIf this is on purpose, add the `destructive-ok` label to the PR and re-run. Say in the PR what is lost and why that is fine.');
  process.exit(1);
}
