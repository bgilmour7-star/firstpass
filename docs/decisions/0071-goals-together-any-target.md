# 0071 · Season goals are set together, and a goal can be at or below the score

Date: 2026-12-13 · Status: accepted by Brett (asked for both, 2026-12-13) · Changes: 0065

## Context
Setting goals took one tab and one save per skill, the page showed only a bare list of what was already set, and the
editor refused a goal at or below the team's current score. A goal of 3.0 when the team is at 4.0 is a fair goal ("keep it
there", or a skill the coach is happy to hold while others grow). The team is simply above it.

## Decision
- **One list, one save.** All seven skills are on one screen, each with its lane, the score now and a goal stepper.
  The coach changes any of them and saves once. One end date covers every goal.
- **The same list is the overview.** Saved goals show Ahead, Behind or Goal reached next to the lane.
- **A goal can be anywhere from 1.0 to 5.0** in 0.5 steps. At or below the score it reads "Goal reached" at once and
  asks nothing of the plan; if the score later drops under it, it falls behind like any other goal.
- **Goals are a tab on Progress** (Latest report, Over the season, Goals), and the other entry points are buttons.
  Other coaches see the same list read-only.

## Database
`set_progress_goal_score` loses its "target above baseline" check (migration `20261216000000_goal_at_or_below_score.sql`,
safe to run twice). The 1.0 to 5.0 range, the 0.5 steps, the date and the head-coach checks stay. The app saves the goals
together by calling it once per skill, so one failing area stops the rest and the message names it.
