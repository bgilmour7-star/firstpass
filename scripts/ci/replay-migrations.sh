#!/usr/bin/env bash
# 1. Replays every file in supabase/migrations/ against a throwaway Postgres, in name
#    order. Proves the whole history builds a working database from nothing (what a new
#    staging project needs).
# 2. Runs each migration this PR adds or changes a second time. CLAUDE.md says migrations
#    must be safe to run twice. Older migrations predate that rule and are never edited
#    once applied, so only new and changed files are held to it.
# Usage: DATABASE_URL=... [ADMIN_DATABASE_URL=...] [BASE_SHA=...] scripts/ci/replay-migrations.sh
set -euo pipefail
: "${DATABASE_URL:?set DATABASE_URL to the throwaway database}"
cd "$(dirname "$0")/../.."

# auth.users and storage.* belong to Supabase's own admin roles, so the bootstrap needs the superuser URL.
psql "${ADMIN_DATABASE_URL:-$DATABASE_URL}" -v ON_ERROR_STOP=1 -q -f scripts/ci/bootstrap-auth.sql 2>/dev/null

run() { # file, label
  if ! psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -q -f "$1" >/dev/null 2>/tmp/replay.err; then
    echo "::error file=$1::$2 failed"
    grep -E "ERROR|DETAIL|HINT" /tmp/replay.err || cat /tmp/replay.err
    exit 1
  fi
}

files=(supabase/migrations/*.sql)
echo "Replaying ${#files[@]} migrations from empty"
for f in "${files[@]}"; do run "$f" "first run"; done
echo "full replay ok"

base="${BASE_SHA:-}"
if [[ -n "$base" && ! "$base" =~ ^0+$ ]] && git cat-file -e "$base^{commit}" 2>/dev/null; then
  changed=$(git diff --name-only --diff-filter=AM "$base"...HEAD -- 'supabase/migrations/*.sql')
  if [[ -n "$changed" ]]; then
    echo "Running new and changed migrations a second time:"
    while IFS= read -r f; do echo "  $f"; run "$f" "second run (must be safe to run twice)"; done <<<"$changed"
    echo "second run ok"
  else
    echo "No new or changed migrations in this change."
  fi
else
  echo "No base commit to compare with; skipping the second-run check."
fi
