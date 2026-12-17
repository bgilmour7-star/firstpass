# Firstpass

Hockey practice planner for U5–U9 teams (age groups: decision 0025). Coaches arrange curated drills into practice plans and stations. Coaches don't author drills: drills come from existing sources or coaches' requests and are reviewed by admins (Brett and the head coach).

## Tracking work
- Status lives on the GitHub Project board (Later, Discovery, Design, Ready to build, Building, Review, Deployed, Parked). `docs/build-plan.md` keeps the detail and checklists and links each ticket as `#n`. How the board moves is in `docs/work-tracking.md`.
- Every task starts from a ticket (one per PR-sized chunk). Open the PR with `Closes #n` (the PR template has it) and tick the matching boxes in the build plan in the same PR. The board follows the PR on its own: draft PR is Building, ready for review is Review, merged is Deployed.
- Before a PR exists, move a ticket by commenting on the issue: `/status discovery`, `/status design`, `/status ready` or `/status building`. Claude posts these comments when work starts or changes. Park with `/status parked` and a one-line reason.
- No more than two tickets in Building. The workflow warns on the ticket when a third goes in.
- A step only Brett can do gets the `needs-brett` label and stays in Review until it's done.

## Read first
- `docs/build-plan.md` — milestones and the next task. Work one task at a time, in order.
- `docs/setup.md` — Supabase, Vercel and environment variables.
- `docs/design-and-build.md` — how we design and build UI: where the design system lives, which control to use (buttons, tabs, segmented), the canvas-first design process, the PR checklist. Read before any UI work.
- `docs/decisions/` — one-way-door decisions. Don't reverse one without writing a new record.
- Product and design decisions live outside the repo: the Technical Design doc and the design-decisions log in the Firstpass Design System (see `docs/build-plan.md` → Links).
- UX patterns every screen follows (warnings on the item, one filter row pre-set from context, suggest never apply, Strava-style capture, plain-word progress) are in the Practice Plan project doc "Firstpass UX patterns".

## Stack
Next.js 15 (App Router, TypeScript) on Vercel · Supabase (Postgres, Auth, RLS) in `ca-central-1` · Tailwind v4 with design-system tokens · zod for validation · vitest.

## Commands
- `npm run dev` — local app. Without Supabase env vars it runs in **local mode**: drills are read from and saved to `content/drills/*.json`, no sign-in.
- `npm run check` — typecheck, lint, tests, drill validation. Run before every commit.
- `npm run drills -- <command>` — drill library CLI (`scripts/drills.ts`): validate, preview, requests, pull, push, resolve, seed.
- `npm run ds:sync` — regenerate tokens and the RinkDiagram module from `design-system/`.

## Rules
- **No child-identifiable data, ever.** Teams, groups (Sharks, Bears, Eagles) and counts only. No player names, photos or birthdates in any table, log or prompt.
- **Coaches in research are named by their research code** (`research_people.code`, e.g. `c-0104`): files in `research/coaches/<code>.md`, admin page `/admin/coaches/<code>`. Never use an email, phone or user id to identify someone, and never commit either.
- **Authorization on the server.** Every page and server action under `/admin` calls `requireAdmin()` (`src/lib/auth.ts`), and every table has RLS. A new table without RLS policies is a bug.
- **Storage goes through the stores:** `src/lib/drills/store.ts` (drill review) and `src/lib/app/store.ts` (teams, plans, live library) and `src/lib/requests/store.ts` (coaches' drill requests) and `src/lib/progress/store.ts` (team progress scoring, decision 0030). Don't query Supabase from components. Coach pages call `requireTeam()`.
- **Controls come from `src/components/ui/`** (decisions 0060, 0072): `Button`/`LinkButton`, `Tabs`, `Segmented`, `Chip`, `Stepper`. Never hand-write a button, tab or segmented class string; a new variant is added to `registry.ts` in the same PR. Design new things on a canvas first and wait for Brett's go-ahead (`docs/design-and-build.md`); a design that needs a new token, control, mark or chart piece lists it on a "New in the design system" board and follows section 7 there.
- **Diagrams are RinkDiagram specs**, rendered only by the design-system module (`src/lib/ds/bundle.mjs`, generated). Never hand-draw a rink. Use design-system tokens (`bg-surface-200`, `text-ink-200`, `font-display`...), not raw colours.
- `src/lib/ds/`, `src/styles/tokens.css` and `src/styles/ds-bundle.css` are generated. Change `design-system/` and run `npm run ds:sync`.
- **Database changes: Claude runs the SQL.** Run migrations, seeds and data fixes yourself with the Supabase connector (`execute_sql`, project `hxpwsjqibphnhbzxyjiw`) once Brett has asked for the change (for a migration: once he's merged the PR, unless the PR says to run it first). Still put the full SQL in the reply, every time, so Brett can see what ran. Only when the connector isn't available (or the run is refused) does Brett run it in the SQL editor: then paste the full SQL, never just the file name. Make migrations safe to run twice (`if not exists`, `create or replace`, `drop policy if exists`). Acting as Brett in data (an `updated_by`, an admin row), use his account `bgilmour7@gmail.com`, never `brett@paddio.ca`.
- **Speed applies to every page, admin included** (build plan milestone 10). Each route section has a `loading.tsx` shaped like the page (`src/components/skeleton.tsx`: `PageSkeleton`, `AdminTableSkeleton`, `AdminDashboardSkeleton`); a read that a layout, page or tab strip shares is wrapped in `cache()` so it runs once per request; independent reads run together in `Promise.all`; send a page only the data it shows. A new page without these is not done.
- `SUPABASE_SERVICE_ROLE_KEY` is for `scripts/` only, never imported by `src/`.

## Diagrams: first draws and change requests
Reviewers ask for diagram changes on the drill review screen; new drills need a first diagram. Both are done with the **rink-diagram** skill (`.claude/skills/rink-diagram/SKILL.md`): the request loop (`requests` → `pull` → edit → `preview` and look → `push` → `resolve`), coordinates and zones, notation, and the checks before pushing. Each morning the "Firstpass morning" scheduled task (Part F) works the open requests with that skill, up to 5 a run. "Work the diagram requests" means: run that skill.

## Drill requests from coaches
Coaches ask for new drills or suggest changes (decision 0018). Each morning the "Firstpass morning" scheduled task works them with the **drill-requests** skill (`.claude/skills/drill-requests/SKILL.md`): draft a new drill In review, or store a change as a proposal; never make anything live. "Work the drill requests" means: run that skill.

## Coach feedback
Coaches send bugs, ideas and "confusing" items from inside the app (decision 0067); Brett works them in Admin → Feedback. The morning run (the "Firstpass morning" scheduled task, Part E) tags themes and drafts a reply with the **feedback-triage** skill (`.claude/skills/feedback-triage/SKILL.md`, CLI: `npm run feedback`). It never sends, never changes a status and never touches the GitHub issue. "Triage the feedback" means: run that skill.

## Reviewing pull requests
Claude merges its own PRs once the review passes (see Shared conventions). Claude reviews first with the **pr-review** skill (`.claude/skills/pr-review/SKILL.md`) and posts the verdict on the PR. A PR that touches the database, sign-in, emails, `/admin`, `scripts/` or a public route gets a full review from a fresh agent that didn't write it; UI-only changes get a light review (checks and screenshots). "Review PR #n" means: run that skill.

## Shared conventions (all of Brett's repos)
- **Commit as the repo owner**: `git -c user.name=bgilmour7-star -c user.email=279498074+bgilmour7-star@users.noreply.github.com commit …`, ending the message with `Co-Authored-By: Claude <noreply@anthropic.com>`. Vercel Hobby won't deploy a commit authored by any other account. (Squash merges from GitHub are authored by Brett, so a PR's own commits can come from anyone.)
- **Branch and PR by default; Claude merges after a passing review.** Merge (squash, via REST) when the pr-review verdict is **Ready to merge** (fix any **Merge after fixes** items first, re-run checks, and get a fresh-agent re-check if the fix touched the database, sign-in, emails, `/admin`, `scripts/` or a public route), checks are green, and nothing on the ticket carries `needs-brett`. Don't merge on **Don't merge**, a failing check, or a step only Brett can do; report those to him and stop. Brett is told in the reply what merged and what ran; he can still say "hold" or revert. For a migration: merge, then run the SQL with the connector as above and verify it. Exception: the "Firstpass morning" scheduled task commits drafted and redrawn drill JSON and `research/` files straight to `main`.
- **Data stays in Canada**: Supabase `ca-central-1`, Vercel functions `yul1`. Anything new that sends personal data outside Canada (a US API, analytics) is called out in the PR and on the privacy page.
- **Database changes**: migrations in `supabase/migrations/`, safe to run twice, never edited once applied, never made in the dashboard. Claude runs the SQL with the Supabase connector and shows the full SQL in the reply; if Brett has to run it himself, paste the full SQL, every time.
- **Brett's account for Firstpass is `bgilmour7@gmail.com`** (GitHub, Vercel, Supabase, admin). Don't use `brett@paddio.ca` for anything in this project.
- **Secrets** live in Vercel env vars and `.env.local`, never in the repo. The service-role key never reaches client code.
- **Times**: store UTC, show `America/Vancouver`, always converting through the zone name (B.C. is UTC-7 year-round since 2026-11-01).
- **Words Brett publishes as himself** (site copy, emails, case studies) follow the `my-writing-style` skill.
- If a task is ambiguous or conflicts with this file, stop and ask.
