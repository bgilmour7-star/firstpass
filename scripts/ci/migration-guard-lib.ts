// Finds statements in a migration that destroy data or change a column's type. Used by the
// migration guard in CI (scripts/ci/migration-guard.ts, docs/ci.md). Pure text, no database.

/** Replace the body of function-like dollar-quoted blocks (create function, cron.schedule) with
 *  nothing: code that runs later is not a change to data now. `do` blocks are kept, they run now. */
function stripFunctionBodies(sql: string): string {
  return sql.replace(/\$([a-z_]*)\$[\s\S]*?\$\1\$/gi, (match, _tag, offset: number) => {
    const before = sql.slice(0, offset);
    const stmt = before.slice(before.lastIndexOf(';') + 1);
    return /create\s+(or\s+replace\s+)?(function|procedure)\b|cron\.schedule\s*\(/i.test(stmt) ? ' ' : match;
  });
}

function clean(sql: string): string {
  return stripFunctionBodies(sql)
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/--[^\n]*/g, ' ')
    .replace(/'(?:[^']|'')*'/g, "''")
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

const ALWAYS: [RegExp, string][] = [
  [/\bdrop\s+table\b/, 'drops a table'],
  [/\bdrop\s+schema\b/, 'drops a schema'],
  [/\bdrop\s+type\b/, 'drops a type'],
  [/\bdrop\s+extension\b/, 'drops an extension'],
  [/\btruncate\b/, 'truncates a table'],
  [/\bdelete\s+from\b/, 'deletes rows'],
];

/** Each finding is a short description plus the statement it came from. */
export function findDestructive(sql: string): string[] {
  const found: string[] = [];
  for (const raw of clean(sql).split(';')) {
    const stmt = raw.trim();
    if (!stmt) continue;
    const shown = stmt.length > 110 ? `${stmt.slice(0, 107)}...` : stmt;
    for (const [re, why] of ALWAYS) if (re.test(stmt)) found.push(`${why}: ${shown}`);
    if (/^alter\s+table\b/.test(stmt)) {
      // `drop column x`, `drop x` and `drop column if exists x` all lose data. Dropping a
      // constraint, default or not-null does not.
      if (/\bdrop\s+(?!constraint\b|default\b|not\s+null\b|identity\b|expression\b)/.test(stmt)) {
        found.push(`drops a column: ${shown}`);
      }
      if (/\balter\s+(column\s+)?\S+\s+(set\s+data\s+)?type\b/.test(stmt)) {
        found.push(`changes a column type: ${shown}`);
      }
    }
  }
  return found;
}
