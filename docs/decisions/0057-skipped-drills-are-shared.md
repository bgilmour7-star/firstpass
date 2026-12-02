# 0057 · Skipped drills are shared, and ice time counts what ran

Date: 2026-12-02 · Decided by: Brett ("lookup the skipped value and show it on the check in for the next coach that completes it")

## Decision
- **Skipped is a fact about the practice, not an opinion.** Check-in marks gain `skipped` and `ran`
  (`markSchema.rating` in `src/lib/plans/checkin.ts`). Any coach can record it; it is not limited to the head coach.
- **Latest saved mark wins** (`effectiveSkips`): for each block, the newest saved mark among skipped / ran / hit / flop
  decides. A block is skipped only if that mark is `skipped`; a Big hit or Flopped means it ran. Ties go to the later
  entry, so the answer is the same every time.
- **Prefilled for the next coach**: the check-in shows "Skipped, marked by Kara" and the coach can take it back
  ("it ran"). Every coach's save writes its own copy, so no coach's answers are overwritten.
- **Skipped means the whole block.** Rotation zones keep their own Big hit / Flopped; the rotation has one Skipped button.
- **Suggestions**: a skipped drill is offered once, in place of a block of the same kind (`carry` rule, counts in the cap of
  three). Skipped twice in a row is not offered again. Skipped marks never count as a Big hit or Flop.
- **Ice time as run** (`asRun`): skipped blocks count as zero minutes in season focus and goal shares, and don't make a drill
  "known" or count as a run. A practice nobody checked in on counts as planned.
- Big hit gets a **Star for the team** in the check-in (decision 0012). Kids loved it (heart) and team favourite (star) stay separate.

## Why
Assistant coaches often check in before the head coach. A head-coach-only skip would be missing or wrong half the time,
and asking every coach to repeat it is the kind of friction check-ins can't afford.

## Revert trigger
If check-in completion falls by more than a quarter against the prior four weeks, or the median check-in passes 40 seconds,
fold "How did each drill go?" behind "Anything stand out?".

## No migration
Marks are stored as JSON; old check-ins have no skipped marks and read as before.
