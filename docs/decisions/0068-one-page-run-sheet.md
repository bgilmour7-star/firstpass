# Decision: The printout is a one-page run sheet
Status: Accepted · 2026-12-12 (Brett, from coach feedback and the "Firstpass planning changes" canvas)

## Context
A coach asked for every drill on the first page of the printout, so he doesn't flip pages at the boards. His 60-minute practice printed on 3 pages: every drill had a full-size diagram, all its steps and cues, and a block that didn't fit moved to the next page whole.

## Decision
The printout (`/plans/[id]/print`) is one page, the run sheet (`src/components/run-sheet.tsx`):
- Header: team, date, time, ice, groups and counts, and all the gear for the practice in one line.
- One row per block: start time and minutes, the name, a run-type tag with its icon (Together, Rotate, Squads), the drill's subtitle, its gear and a diagram thumbnail. Every thumbnail is the same height.
- Levels: the level chips, then one line per level, the first with its minutes, the next with its start time and what it adds.
- Rotate: each station's name and which group starts there (easiest group at the first station).
- Squads: each group's station and its version.
- Left out: cues, the full steps and whistle times. The plan in the app still has them.

The shared link and the parent view keep `PlanView` as before.

## Revisit when
A long plan (more than about 10 blocks) no longer fits on one page, or coaches ask for the full detail on paper again.
