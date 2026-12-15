// Finds statements in a migration that destroy data or change a column's type. Used by the
// migration guard in CI (scripts/ci/migration-guard.ts, docs/ci.md). Pure text, no database.
//
// A small lexer walks the SQL once so comments, string literals, quoted identifiers and
// dollar-quoted bodies are handled the way Postgres reads them, then the cleaned text is
// split into statements and checked.

const FUNCTION_START = /create\s+(or\s+replace\s+)?(function|procedure)\b|cron\.schedule\s*\(/;

/** Cleaned, lowercased SQL: comments gone, strings blanked to '', "quoted ids" to q, and the
 *  bodies of functions and cron jobs (code that runs later) removed. `do` blocks and any other
 *  dollar-quoted block run now, so their text is kept and checked as if it were top level. */
function clean(sql: string): string {
  let out = '';
  let i = 0;
  const n = sql.length;
  const stmtSoFar = () => out.slice(out.lastIndexOf(';') + 1);
  while (i < n) {
    const c = sql[i];
    const two = sql.slice(i, i + 2);
    if (two === '--') {
      const end = sql.indexOf('\n', i);
      i = end === -1 ? n : end;
      out += ' ';
    } else if (two === '/*') {
      const end = sql.indexOf('*/', i + 2);
      i = end === -1 ? n : end + 2;
      out += ' ';
    } else if (c === "'") {
      // E'...' strings treat backslash as an escape (E'\'' is one quote, not the end).
      const escapes = /[eE]/.test(sql[i - 1] ?? '') && !/[A-Za-z0-9_]/.test(sql[i - 2] ?? ' ');
      i++;
      while (i < n) {
        if (escapes && sql[i] === '\\') i += 2;
        else if (sql[i] === "'" && sql[i + 1] === "'") i += 2;
        else if (sql[i] === "'") { i++; break; } else i++;
      }
      out += "''";
    } else if (c === '"') {
      i++;
      while (i < n) {
        if (sql[i] === '"' && sql[i + 1] === '"') i += 2;
        else if (sql[i] === '"') { i++; break; } else i++;
      }
      out += 'q';
    } else if (c === '$') {
      const m = /^\$([A-Za-z_][A-Za-z0-9_]*)?\$/.exec(sql.slice(i));
      if (!m) { out += c; i++; continue; }
      const tag = m[0];
      if (FUNCTION_START.test(stmtSoFar().toLowerCase())) {
        const end = sql.indexOf(tag, i + tag.length);
        i = end === -1 ? n : end + tag.length;
        out += ' ';
      } else {
        i += tag.length; // a block that runs now (do ...): keep lexing its contents
        out += ' ; ';
      }
    } else {
      out += c;
      i++;
    }
  }
  return out.replace(/\s+/g, ' ').toLowerCase();
}

const ALWAYS: [RegExp, string][] = [
  [/\bdrop\s+table\b/, 'drops a table'],
  [/\bdrop\s+schema\b/, 'drops a schema'],
  [/\bdrop\s+type\b/, 'drops a type'],
  [/\bdrop\s+(foreign\s+table|owned|database)\b/, 'drops a foreign table, owned objects or a database'],
  [/\bwhen\s+(not\s+)?matched\b.*\bthen\s+delete\b/, 'merge deletes rows'],
  [/\bdrop\s+extension\b/, 'drops an extension'],
  [/\bdrop\s+(materialized\s+view|sequence|domain)\b/, 'drops a materialized view, sequence or domain'],
  [/\btruncate\b/, 'truncates a table'],
  [/\bdelete\s+from\b/, 'deletes rows'],
  [/\bexecute(?![a-z0-9_])(?!\s+(on|function|procedure)\b)/, 'runs dynamic SQL (execute), which this guard cannot read'],
];

/** Each finding is a short description plus the statement it came from. */
export function findDestructive(sql: string): string[] {
  const found: string[] = [];
  for (const raw of clean(sql).split(';')) {
    const stmt = raw.trim();
    if (!stmt || /^(grant|revoke)\b/.test(stmt)) continue; // privileges, e.g. `revoke truncate`
    const shown = stmt.length > 110 ? `${stmt.slice(0, 107)}...` : stmt;
    for (const [re, why] of ALWAYS) if (re.test(stmt)) found.push(`${why}: ${shown}`);
    if (/\balter\s+table\b/.test(stmt)) {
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
