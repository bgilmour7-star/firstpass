# 0076 · Progress: Monthly and Season tabs, drill minutes, skill colours

Date: 2026-12-14 · Decided by: Brett (approved the Progress boards on the "Season goals: overview page and edit sheet" canvas, rows 6 to 9) · Extends: 0060, 0071, 0072

## Context
Progress had three tabs (Latest report, Over the season, Goals) that showed the same goals three ways, drew the goal flag, pace tick and average dot differently on each, and said nothing about what the practices worked on. Coaches could not tell from a skill's score what to do about it.

## Decision
1. **Two tabs: Monthly (`/progress`) and Season (`/progress/season`).** The Goals tab goes; `/progress/goals` redirects to Season. Goals show where they are read: on each skill row of Monthly and as lanes on Season. "Progress" is the page title and "Edit goals" is one page-level button on both tabs (0071's sheet, `?edit=1`, works on either).
2. **One meaning for each mark everywhere:** blue dot = team average now, black tick = where the goal needs it now, flag = season goal. One component, one legend.
3. **Skill groups on tap.** Each skill row has "Skill groups (N)", closed by default, listing the real group scores (15 groups under 7 skills).
4. **Drill minutes, not practice time.** A drill counts in full toward every skill group it lists (Main and Some both), so skill minutes can add up to more than the time on the ice, and every place that shows them says "drill minutes". This is the same rule as the practice focus (every station counts its full minutes) and is separate from `ice-time.ts` shares (Some counts half), which goal targets depend on and which do not change.
5. **Which practices count in a month:** the practice date has passed (America/Vancouver) and it has at least one block that was not skipped. There is no "held" state. A drill skipped at check-in is left out of the minutes, stays on the plan struck through with a "Skipped at check-in" tag, and is named on the practices page.
6. **A month with no ratings yet** shows "—", never zero. The practices page still works for it.
7. **A practices page** (`/progress/practices?month=&skill=`) is the drill-in from a skill row, a month or a cell: practice-by-practice bars, a roll-up by skill group, a clearable skill chip and a back link to the same month. Suggestions on a zero-minute skill (add a drill) are held back until coaches use the page; they will propose and never apply.
8. **Bars for quantities, pips for ratings.** The 2026-10-12 "no bar charts" rule was about ratings. Minutes are a quantity and may be bars; ratings stay pips and the level bar.
9. **Skill colours are tokens** (`skill-skating`, `skill-puck`, `skill-passing`, `skill-shooting`, `skill-checking`, `skill-game`, `skill-effort`, with `on-skill` for text), light and dark, chosen for the widest gaps (closest pair 0.15 in OKLab in both themes, neighbours in the fixed order 0.22 or more). Checking's green and Effort & fun's steel blue are near the on-pace green and brand blue, so: no skill uses the behind-pace orange; a status always has a word or mark as well as a colour; a skill is always named or numbered in its block; and the skill order is fixed (Skating, Puck control, Passing, Shooting, Checking, Game sense, Effort & fun).

## Not decided here
Whether to add an explicit "practice held" state (a migration) if cancelled practices that were never edited show up in real teams. The suggested-drill state on the practices page.

## Consequences
No migration: everything is derived on read from ratings, plans, drills and check-ins. New pieces (marks, Disclosure, minutes bar and grid, removable Chip, status tag) arrive with the PRs that first use them, each in `registry.ts` and Admin → Design system (`docs/design-and-build.md` section 7).
