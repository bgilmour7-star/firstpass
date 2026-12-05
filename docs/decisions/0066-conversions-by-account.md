# Decision: Conversions shows where each account came from, by research code
Status: Accepted · 2026-12-05 (Brett)

## Context
Admin → Conversions follows each account through make an account → make or join a team → plan a practice → run a practice, and each team through make a team → plan → run. Decision 0052 saves where an account came from but deliberately made it unlinkable to a person: the report returns days and yes/no answers only. Reading "which accounts from search got stuck" needs the channel next to an account.

## Decision
- `conversion_accounts()` returns one row per confirmed, non-deleted account: its research code (decision 0027), its Vancouver day (not a time), the channel fields from `account_sources` (invited, traced, source, landing), and how far it got. `conversion_teams()` returns one row per team: day, age group, ice, the head coach's research code and how far it got. No emails, user ids, names or team names.
- Brett only: both functions check `can_see_analytics()`, are revoked from public and anon, and are reached through `src/lib/conversions/store.ts`. This amends 0052 for Brett's own admin view only; `account_sources` itself stays unreadable and the Analytics "Where accounts came from" report is unchanged.
- Days only, as in 0052, so a row can't be matched to a day's visits by its time.
- `research_people.internal` marks Brett's own accounts (set on the coach page). Conversions leaves them out by default and has a switch to include them. Only Brett's account is marked for now.
- Definitions: an account is a confirmed, non-deleted auth user. "Planned a practice" is a practice with at least one block. "Ran a practice" is such a practice whose ice time has ended (`practice_ended_at`, America/Vancouver). Overall conversion is last step ÷ first step, rounded half up; total fall-off is 100 minus that; fall-off at a step is the count and percent lost from the step before.

## Limits
- Same limits as 0052: same day, same browser; older accounts show as Not traced.
- Numbers are tiny. Always read the counts beside the percentages.

## Admin pages
- Admin → Conversions (Accounts, Teams, Associations tabs) replaces Coaches and Leads. `/admin/coaches` redirects to it; a person's own page, `/admin/coaches/<code>`, stays.
- Survey is renamed Research (`/admin/research`). `/admin/survey`, `/admin/leads` and `/admin/waitlist` redirect.
- The old coach waitlist is no longer shown (its rows stay in the database and in Research as people). Association asks stay email-only, with the status control now under Associations.
- Admin → Analytics keeps its "Teams and coaches" block for now; Conversions covers the same ground and the block can go once Brett is happy with it.
