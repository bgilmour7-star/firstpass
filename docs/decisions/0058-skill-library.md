# 0058 · Skill library: topics, skills and opaque ids

Date: 2026-12-02 · Decided by: Brett ("shouldn't the ids be unique strings, and then we can change the slug or name to whatever we want?")

## Decision
- **Three tiers, in code and copy:** area (the scored areas, `FOCUS_ATTRIBUTES`; seven since 0062) → **topic** → skill.
  Not "skill group": that already means Sharks, Bears and Eagles (decisions 0006 and 0026).
- **Ids are opaque and permanent**: `tp_` (topic) or `sk_` (skill) plus six random characters from a 30-letter alphabet,
  e.g. `sk_x7k2mq`. They are never derived from a name or from the hierarchy, so a skill can be renamed, reworded or moved to
  another topic without its id changing, and an id is never reused. `npm run skills -- id tp|sk` prints a new unused one;
  the library test fails on a duplicate.
- **The library is content in the repo** (`content/skills/library.json`, `src/lib/skills/`). The sheet was the draft; the
  repo is the source of truth from here.
- **Drills carry additive tags**: `topics` and `skills`, each `{ id, level }` with level 1 (Some) or 2 (Main), default `[]`.
  `focus` stays the source for scoring and ice time. An id that isn't in the library fails `npm run drills -- validate`;
  a topic in an area the drill's focus doesn't have is a warning.
- **Scoring is unchanged**: it stays on the six areas. Every topic and skill rolls up to exactly one area (`areaOf`).
- **Tags are proposals until an admin approves them.** The 14 live drills were tagged by reading their steps and codes.
  Hockey Canada codes are used only to propose, never shown to coaches.

## Why opaque ids
Plans and check-ins will store these ids. A readable slug invites someone to "fix" it, and a hierarchy-prefixed slug makes
moving a skill between topics a breaking change. Short random ids cost readability in raw JSON; every id sits next to its
name in the library file, and the CLI lists topics by name.

## Not yet
Admin drill review has no topic picker (edit the drill JSON and push). Skill-level tags (`skills`) exist in the schema but no
drill uses them. Practice focus (`focusSkill`) and the check-in's next focus come later in milestone 15.
