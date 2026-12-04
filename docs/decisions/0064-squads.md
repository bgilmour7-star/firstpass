# 0064 · A team's groups are called squads

Date: 2026-12-03 · Decided by: Brett · Amends: 0006, 0026, 0048 (wording only) · Follows: 0063

## Context
0063 puts a rating on each of the 15 skill groups (topics in the library). Until now "skill group" also meant a team's
Sharks, Bears and Eagles (0006, 0026, 0048). One word for two things would confuse coaches on the rating screen.

## Decision
- **A team's groups are squads** in everything coaches read in the app: Team settings, the new-team steps, the plan
  builder, the drill shape label ("Squads", was "Skill groups") and the drill request form.
- **"Skill group" now means one of the 15 topics** (Edge control, Passing and receiving...) in coach-facing copy.
- **Nothing stored changes.** Group slots, `groupModel: 'stations'`, ids and plans keep their names and values. Only
  labels and comments change.
- **Public pages are not changed yet** (landing, the U7 pages, the PDF comparison, associations, privacy, structured data).
  They still say "skill groups" for squads, and some of that is search copy. They need a read and a rewrite together
  (follow-up, Brett to approve the wording).

## Why
"Squad" is short, hockey-natural and unused in the app, so it can't clash with anything. Adding one word to learn is
the cost; we only use it where the old copy said "skill group".
