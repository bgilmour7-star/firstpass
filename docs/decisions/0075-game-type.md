# 0075: Game is a practice type, not a scrimmage

Date: 2026-12-13. Status: accepted (Brett).

A scrimmage is small-area play inside a practice; a game is a real game. **Type `game`** (DB check constraint widened, migration `20261217000000_practice_type_game.sql`).
- **Plan:** always starts blank (never a copy of the last practice or game): Warm-up, Game, Wrap-up & shout-outs (`gameBlocks`). No small-game block.
- **After:** a short check-in (how it went, what to work on next), worded for a game: email, form, logged line and next plan's recap say "game". It reuses the scrimmage check-in form (`isScrimmageLike`).
- Games don't count toward season skills.
