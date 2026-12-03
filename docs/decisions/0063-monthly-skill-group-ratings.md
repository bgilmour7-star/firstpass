# 0063 · Monthly skill group ratings replace counts of skaters

Date: 2026-12-03 · Decided by: Brett · Changes: 0030 (scoring, report, goals), 0062 (what is scored)

## Context
Scoring each month asks a coach to place every skater at a level for seven areas. Brett found the wider direction too
complex and asked to start simple: one rating per skill group, 15 in all, and compute the areas from them.

## Decision
- **Once a month every coach gives each skill group one rating, 1 to 5**: "Where is the team on Edge control?" It is the
  level most of the team is at. 15 ratings a month (the 15 topics in `content/skills/library.json`). **Counts of skaters
  are retired**: no per-level counts, no team size on a round.
- **An area's score is the average of its groups' ratings.** The report, the season page and the emails use ratings and
  area averages instead of counts.
- **Level descriptions are written per skill group, per age group**, one line per level, with the skills placed at that
  level shown under it as examples. U7 is drafted (75 lines, project Sheet "Level descriptions"), marked draft until a
  coach has read it. Another age group needs its own set before its teams see Progress (as today).
- **Context on the rating screen:** the coach's own rating last month, and the all-coach average for last month. Never
  this month's other coaches (0030 P2: score on your own first).
- **Copy says "skill group".** In code the tier stays `topic` (0058). Decisions 0006 and 0048 use "skill group" for a
  team's Sharks, Bears and Eagles; that clash is accepted for now and needs a word for the team's groups before launch.
- **Season goals and pace are paused** until we decide goals at area level. Existing goals stay stored, hidden.
- **Past rounds keep their counts** and stay readable as they were scored. New rounds hold ratings.

## Why
15 taps on one scale is faster and easier to answer honestly than spreading kids across five levels. It still gives a
number per skill and a number per area, which is what the report needs.

## Risk, accepted
A single rating hides the spread: a team with half the kids at level 1 and half at 5 rates as 3. Coaches are asked for
the level "most of the team is at", so a split team will be rated by judgment. If reports show coaches disagreeing for
that reason, add "some are ahead" later.

## Build (milestone 14)
A: tables and save function, rating screen. B: report and season page on ratings. C: emails and analytics. D: goals at
area level (needs its own decision). Each PR ends with `npm run check` and screenshots.
