# CI

`.github/workflows/ci.yml` runs on every pull request and on every push to main. Four jobs, and the ruleset (when on) requires them by name (`migration-guard` runs on pull requests only):

| Job | What it runs | Fails when |
|---|---|---|
| `check` | `npm run check`: typecheck, lint, tests, `ui:audit --check`, `drills validate` | any of those fails |
| `build` | `rm -rf .next && next build`, with no Supabase variables (local mode) | the production build breaks |
| `migrations` | `scripts/ci/replay-migrations.sh` on Supabase's Postgres 17 image | a migration does not apply from an empty database, or a migration this PR adds or changes is not safe to run twice |
| `migration-guard` | `scripts/ci/migration-guard.ts` on the migrations the PR adds or changes | a migration drops a table, column, schema or type, truncates, deletes rows, changes a column type, edits or deletes an existing migration file, or runs dynamic SQL (`execute`), and the PR has no `destructive-ok` label |

## Destructive migrations

Add the `destructive-ok` label to the PR when losing data is the point (say what is lost and why that is fine in the PR), then the guard passes and says what it allowed. Allowed without the label: `drop policy/trigger/function/view/index`, `create or replace`, adding columns and tables, dropping a constraint, default or not-null. Statements inside `create function` bodies and `cron.schedule` bodies are not checked: they are code that runs later. Anything else that runs now is checked, including `do` blocks; `execute` there fails because the guard cannot read dynamic SQL. Not caught: calling a function you created in the same migration that deletes or drops, `update ... set col = null`, and anything a person does by hand in the dashboard. The label is a person's decision, and anyone with write access to the repo can add it, so the PR description is where the reason goes. Rules live in `scripts/ci/migration-guard-lib.ts`, with tests.

## Migration replay

- Every file in `supabase/migrations/` is applied in name order to a throwaway database. This is also what builds a new staging project.
- Only migrations a PR adds or changes are applied a second time. Older ones predate the "safe to run twice" rule and are never edited once applied (CLAUDE.md), so they are not held to it.
- The Supabase image has bare `auth` and `storage` schemas. `scripts/ci/bootstrap-auth.sql` adds the columns and tables our migrations read. If a new migration uses another Supabase-owned table or column, add it there.
- No real data and no real project is involved. The script refuses to run against any host but localhost.

## Run it yourself

`npm run check` and `npx next build` are the same commands CI runs. The replay needs Docker and a Supabase Postgres image; use CI for it.

## Dependencies and code scanning

- `.github/dependabot.yml`: weekly on Monday morning (Vancouver), npm minor and patch updates in one grouped PR, GitHub Actions updates in another, at most three open. Security updates arrive on their own as soon as an advisory exists. A Dependabot PR gets the same `check`, `build` and `migrations` jobs; merge it only when they are green.
- `.github/workflows/codeql.yml`: GitHub code scanning for the app code and the workflows, on every PR, on main and weekly. Alerts show on the PR and under Security → Code scanning. It does not block a merge unless the ruleset is told to.
