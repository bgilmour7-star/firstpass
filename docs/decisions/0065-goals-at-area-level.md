# 0065 · Season goals are a target score per area

Date: 2026-12-04 · Status: accepted by Brett (steps and date answered 2026-12-04) · Changes: 0030 P4 (goals are a target spread), 0031 (a goal for every skill)

## Context
0063 retired counts of skaters and paused goals and pace. A goal today is a target spread ("6 kids at level 3 or better"),
which needs counts. Ratings give each area a score from 1.0 to 5.0 (the average of its skill groups), so a goal can be a
score. Pace, status, ice-time share and plan steering already work on scores only; the spread was just how the target was
entered and described.

## Decision
- **A goal is a target score for one area and a date.** "Raise Skating from 2.4 to 3.5 by March 15." One active goal
  per area (seven areas, 0062), set by the head coach, as today.
- **The target moves in steps of 0.5** (Brett), from the area's current score up to 5.0. The editor starts at the current score
  plus 1.0 (capped at 5.0), so setting a goal is one tap and a date.
- **The editor shows the skill groups under each area** with their team averages, so the coach sees which ones hold the
  area back. The goal is still at area level: no goals on single skill groups (15 would be too many to follow).
- **Nothing else about pace changes.** The straight line from the baseline score to the target on the date, the
  status words (On pace, Ahead, Behind this month's target, Goal reached, Short of goal), the ice-time share by gap with
  its 10% floor, and one goal swap per plan all keep working. They read the area score from ratings rounds.
- **Dropped:** the target spread, "about N kids up a level" and "N of 12 at level 3 or better". Without counts there is
  nothing to say about kids.
- **Unpaused when this ships:** goals page, goal cards on the report, pace, the season page's goal lines, home progress
  flags and goal-based steering.
- **Old spread goals stay stored and hidden**, as 0063 said. They are not converted: their score target would be
  the old spread's average, but the baseline was counted differently. A head coach sets new ones.

## Database
- `progress_goals` gets `target_score numeric(2,1)` (1.0 to 5.0, a multiple of 0.5) and `target` becomes nullable.
  New goals fill `target_score` only. The "one active per area" index and RLS stay.
- New `set_progress_goal_score(team, attr, target, by_date)`, head coach only, a date in the future, target above
  the baseline, checks like the old function. The old function stays for rounds already stored.
- **Baseline score is passed in by the app**, computed from the round's ratings with the same code as the report.
  The area-to-group mapping lives in `library.json`, not in SQL, and a head coach can only affect their own team's chart,
  so the function checks the range (1.0 to 5.0) and not the value. Accepted.

## Why
A target score is the same size of decision as the old spread with one input instead of five, and it matches what the
coach rates each month. It keeps every pace and steering rule we already built and tested.

## Risk, accepted
A score target hides how: 2.4 to 3.5 could be one group jumping or all of them nudging. The group list in the editor and
the group averages on the report are where a coach sees which. If coaches ask for it, add goals on skill groups later.

## Season end date (Brett, 2026-12-04)
- **Default: the team's last practice in the calendar feed.**
- **No feed or no practices: no default, and no assumed date.** The coach enters their own end-of-season date before the
  goal can be saved. The March 15 fallback in the current goals editor goes.
- The date is per goal, and the head coach can change it later like any goal.

## Build (milestone 14, PR D)
Migration and `set_progress_goal_score`; goals editor and page (date required when there is no calendar feed, no March 15 fallback); local store; report goal cards and season page copy; unpause
goals, pace and steering for ratings rounds; tests for pace on ratings scores and the 0.5 steps. Full SQL in the PR.
