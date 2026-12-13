# 0074: Plan states are Draft and Edited, derived

Date: 2026-12-13. Status: accepted (Brett).

**Decision.** A plan before its ice time shows one of two chips. **Draft**: still the copy it started as. **Edited**: any coach has changed it since. Derived from the edit log (`planState` in `src/lib/plans/activity.ts`), never set by hand. The card's activity line gives who and when ("B swapped in Pretzel Run, 5h ago"). Done plans and past practices show their own chips as before.

**Calendar slots with no plan are not listed.** Practices plan themselves (decision 0046); Add a practice starts one by hand. The Plan it, Plan anyway and Not ours rows are gone, so there is no way to plan more than one ahead except Add a practice, and `ignoreIceTime` has no entry point (the action stays).

**Why not an explicit Ready.** A state somebody must set is skipped by volunteer coaches, goes stale after an edit, and then says nothing. Revisit if coaches say they wait for "it's set" from the head coach: add an optional Ready per team.

**Check.** Share of practices where a coach edited the plan before the ice time.
