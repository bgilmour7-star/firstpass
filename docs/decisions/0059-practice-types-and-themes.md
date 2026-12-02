# 0059 · Practice types and themes

Date: 2026-12-03 · Decided by: Brett (design: "Firstpass: Practice types, season spine and themes") · Part 1: practice type (build plan 16.1). Themes and the season spine follow in 16.2 to 16.6.

## Decision
- A practice has a **type**: Skills, Scrimmage or Shared ice. It is a column on `practices` (`type text not null default 'skills'`, check constraint), like `ice` and `attendance`, so it can be queried and the plan JSON stays blocks only.
- A new plan **copies the last practice of the same type** on or before its date. With no earlier practice of that type, Skills and Shared ice get the ready-to-run first plan (decision 0023) and Scrimmage gets a short scrimmage plan (warm-up, water, mostly games, huddle).
- The type a new practice starts as: the one the coach picked; else the type of the latest earlier practice on the same weekday (a team's Sunday stays a scrimmage); else Skills. An ice time shared with another team starts as Shared ice, half ice.
- Coaches change the type in Add a practice and in the plan's details. Existing practices are Skills.

## Why
- Sunday is a scrimmage day, but a new plan copied Saturday's skills plan. This is the smallest change that stops that, and it needs no themes or tags.

## Not decided here
- Themes, the season spine, retune and the scrimmage rink-side cue (16.2 to 16.6).

## Revisit when
- Coaches use types beyond these three, or ask for a type per weekday set once on the team.
