# 0071 · A season goal can be at or below the score

Date: 2026-12-13 · Status: accepted by Brett (asked for it, 2026-12-13) · Changes: 0065

## Context
The editor refused a goal at or below the team's current score. A goal of 3.0 when the team is at 4.0 is a fair goal
("keep it there", or a skill the coach is happy to hold while others grow). The team is simply above it.

## Decision
- A goal can be anywhere from 1.0 to 5.0 in 0.5 steps. At or below the score it reads "Goal reached" at once and asks
  nothing of the plan; if the score later drops under it, it falls behind like any other goal.
- The new-goal stepper starts one level above the score and can go down as well as up.
- Setting goals together on one screen is a separate change (goals and progress build plan, tickets 2 and 3).

## Database
`set_progress_goal_score` loses its "target above baseline" check (migration `20261216000000_goal_at_or_below_score.sql`,
safe to run twice). The 1.0 to 5.0 range, the 0.5 steps, the date and the head-coach checks stay.

## Update (goals sheet, #225)
Goals are now set together in a sheet over the Goals overview: every skill in one list, one season-end date for all of them, one save (`saveGoals`). The earlier per-goal dates are no longer shown; saving moves every goal on the sheet to the one date.

Saving sends every goal on the sheet with the one date, so each is set again from the newest report (its starting score and pace line restart there) and a retry after a failure is safe. Browser Back closes the sheet without asking; Cancel, Close, Escape and the backdrop ask when there are unsaved changes.
