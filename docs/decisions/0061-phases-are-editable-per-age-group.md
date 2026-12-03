# 0061 · Phases and themes are editable, per age group, with a publish step

Date: 2026-12-03 · Decided by: Brett · Related: 0058 (skill library), 0059 (practice types and themes)

## Context
The season spine (phases and themes) lived in `content/skills/themes.json`, so changing a name or a line meant a code change. Brett expects the wording to keep evolving, and other age groups need their own sets.

## Decision
- **Admin → Phases** edits the spine for one age group at a time (U5 to U13, switched with chips).
- **Draft, then publish.** Saving keeps edits as a draft only admins see. Publish makes them what coaches' seasons run on. Stored in `theme_drafts` and `theme_published`, one row per age group, RLS: signed-in read of published, admin-only write.
- **Ids are permanent.** Renaming, rewording and moving a theme never changes its id, so a team keeps its place.
- **A theme a team is on can't be removed**, and Publish refuses while that would happen (counts only, through `theme_usage`).
- **Publish needs a clean set:** every phase has two or three themes, every theme has a name, a line and a topic from the skill library.
- **New age groups start empty.** U7 uses `content/skills/themes.json` until its first publish.
- **Skills, not a topic.** A theme teaches one or more skills picked from the library with a search lookup, grouped focus area → topic. A skill belongs to one theme per age group; Publish refuses overlaps and themes with no skills. A theme can span topics.

## Why
- Wording is content, not code. A draft step lets Brett rework a phase without coaches seeing it half done.

## Consequences
- Season code takes the set as an argument (`seasonPosition`, `startOfPhase`); a team's age group decides which set.
- Migration `20261203030000_theme_sets.sql` creates the tables.
