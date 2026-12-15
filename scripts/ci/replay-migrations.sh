#!/usr/bin/env bash
# Replays every file in supabase/migrations/ against a throwaway Postgres, in name order,
# `passes` times (default 2). Migrations must be safe to run twice (CLAUDE.md), so the
# second pass is the proof. Usage: DATABASE_URL=... [ADMIN_DATABASE_URL=...] scripts/ci/replay-migrations.sh [passes]
set -euo pipefail
: "${DATABASE_URL:?set DATABASE_URL to the throwaway database}"
passes="${1:-2}"
cd "$(dirname "$0")/../.."
# auth.users belongs to the auth admin role, so the bootstrap needs the superuser URL.
psql "${ADMIN_DATABASE_URL:-$DATABASE_URL}" -v ON_ERROR_STOP=1 -q -f scripts/ci/bootstrap-auth.sql
files=(supabase/migrations/*.sql)
echo "Replaying ${#files[@]} migrations, $passes passes"
for pass in $(seq 1 "$passes"); do
  for f in "${files[@]}"; do
    if ! psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -q -f "$f" >/dev/null 2>"/tmp/replay.err"; then
      echo "::error file=$f::pass $pass failed"
      cat /tmp/replay.err
      exit 1
    fi
  done
  echo "pass $pass ok"
done
