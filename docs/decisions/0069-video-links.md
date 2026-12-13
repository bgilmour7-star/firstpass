# Decision: Videos on drills
Status: Accepted · 2026-12-12 (Brett)

## Context
Good drills often come from an instructional video (Stopping School came from a six-step stopping lesson). Coaches had no way to watch the source, and Request a drill told them the drafter can't watch videos.

## Decision
- A drill has up to 5 `videos`: `{ url, provider, videoId?, caption? }` in the drill document (decision 0001), default none, so no migration and every older drill still parses.
- Admins add, caption, reorder and remove them on the drill review page, on a drill of any status. It saves with the rest of the draft.
- Coaches see a Watch section on the drill page and drawer **only when the drill has videos**. Nothing for them to add and no empty state. The library card shows "Video" only for drills that have one.
- A video is a 16:9 tile that opens in a new tab (`rel="noopener noreferrer"`). No embedded player, so nothing loads from the video site until a coach taps.
- Only full https links are accepted. YouTube links in any common form are saved as one canonical watch URL, keeping a start time.
- **Thumbnails go through `next/image`.** Only YouTube gets one. The server fetches `i.ytimg.com/vi/<id>/hqdefault.jpg` (`remotePatterns` in `next.config.ts` allows that path only) and serves it from our own address, so a coach's browser never contacts Google until they tap the tile. Other links, and any thumbnail that fails to load, get a plain play tile.

## Later
Videos on "Suggest a change"; a Vimeo thumbnail; drag to reorder; the printed run sheet; a start time per level.

## Revisit when
Vercel's image optimisation allowance is a problem (fall back to the plain tile for every video), or a second admin can edit live drills (edits to a live drill take effect at once).
