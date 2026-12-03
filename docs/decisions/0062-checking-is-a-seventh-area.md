# 0062 · Checking is a seventh scored area

Date: 2026-12-03 · Decided by: Brett · Changes: 0058 (the six scored areas), 0030 and 0031 (scoring and goals)

## Context
Hockey Canada's U7 plans teach stick checks (4.2.01 to 4.2.04) from Phase 2, and pick-up of the puck on the boards in Phase 3. The library had nowhere to put them, so Brett asked for a Checking area.

## Decision
- **Checking** joins `FOCUS_ATTRIBUTES` between Shooting and Game sense. It is scored every month, gets goals and an ice-time share, and drills can carry it as a Main or Some focus, like the other six.
- Two topics to start: **Stick checks** (press, lift, poke, sweep) and **Winning the puck** (pick up the puck on the boards).
- **U7 level descriptions** for Checking are a first draft in `src/lib/progress/levels.ts` (set version `U7-2026-12-03`). U7 checking is stick checks only, no body contact. They need a coach's read.
- **Past rounds and goals are untouched.** They simply have no Checking answer; reports show it as not scored yet.
- **The database** allows the new area in goals and score saving (`20261203040000_checking_area.sql`).
- Hockey Canada codes were used to find the gaps and are not stored in the library (0058: codes only propose, never shown).

## Cost, accepted
One more skill for volunteer coaches to place each month, and every ice-time share drops from 1/6 to 1/7 by default (the 10% floor still holds).

## Also in this change
38 skills from the Phase 1 to 3 plans added to the library (44 to 82), each with a draft U7 level hint from the phase it first appears in. Skills stay individual, one per Hockey Canada code or named move.
