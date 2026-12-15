# Design and build: how we work

The one page a new chat reads before it designs or builds UI. It says where each rule lives and what to do, so a
decision made once is followed every time. `CLAUDE.md` links here. When a rule changes, change it here and in the
decision record, in the same PR.

## 1. Where things live (source of truth)
| What | Where | Rule |
|---|---|---|
| Colours, type, spacing, radius | `design-system/tokens.json` → `npm run ds:sync` | Tokens only (`bg-surface-200`, `text-ink-200`). No raw colours outside emails. |
| Shared controls | `src/components/ui/` + `registry.ts` | Code is the source of truth (0060). Use the control; don't copy its classes. |
| Chart and data pieces (marks, bars, grids) | `src/components/` (`level-bar.tsx`, `progress-chart.tsx`, `progress-lanes.tsx` today) + `registry.ts` | Same rule as controls: one component per mark or chart piece, registered, in the catalogue. A screen never redraws a mark. |
| Live catalogue | Admin → Design system | Renders from the registry, both themes. Look here first. |
| What a design adds to the system | The canvas board "New in the design system" and the plan's design-system table | Section 7. Written before the build starts, so the approval covers it. |
| Why a control looks the way it does | `docs/decisions/` | Don't reverse a decision without a new record. |
| Rinks | RinkDiagram module only | Never hand-draw a rink. |
| UX patterns | Project doc "Firstpass UX patterns" | Warnings on the item, one filter row, suggest never apply, plain words. |

## 2. The controls (decision 0072, extends 0060)
- **Buttons:** `Button` / `LinkButton`. Kinds: primary (one per screen), secondary, accent (sparing), text, destructive (outline, never filled). Sizes `md` 44px, `lg` 48px. Icon optional, left, decoration only. Never write a filled-blue `<button>` class string by hand.
- **Tabs:** `Tabs` moves between sibling pages (underline, links). `Segmented` switches the view of the same content in place (blue selected). Pills are never tabs. `Chip` is for filters and multi-choice.
- **Others:** `Stepper`, `RowCard`, `NextUpCard`.
- Need something the registry lacks? That is a design decision, not a code one: see section 4.

## 3. Before you build a screen
1. Open Admin → Design system (or `registry.ts`) and list which controls the screen uses. Any new variant is added to the registry in the same PR.
2. Phones first: 44px touch targets, no hover-only actions, sheets are full screen on a phone.
3. Every new route section gets `loading.tsx` shaped like the page; shared reads in `cache()`; independent reads in `Promise.all`.
4. Copy: plain, short, "I" voice, no jargon, no exclamation marks. Words Brett publishes as himself follow `my-writing-style`.

## 4. Designing something new or changing a look
1. Design on a canvas (a Design artifact the user can comment on), never as PNGs. Start from the design system and its components; a canvas does not invent a one-off version of something that exists (0060).
2. Show every state: empty, filled, editing, error, desktop 1440 and phone 390, light and dark where it matters. Use real-looking data (3 to 4 months of scores, not placeholders).
3. List what the design adds to the system (new tokens, controls, marks, chart pieces, variants) on one canvas board, "New in the design system", with each piece's states in light and dark. Brett's approval covers that board too. A design with no such board has either added nothing or hidden it: say which.
4. Don't build until Brett says the design is right.
5. When he approves: write or update the decision record, add or change the control in `ui/` and the registry, then build the screen from it.

## 5. Build process
- Every task starts from a ticket (one per PR-sized chunk); comment `/status building`; max two in Building. PR opens with `Closes #n`, ticks the build-plan boxes.
- `npm run check` before every commit. Screens looked at (1440 and 390) before review, with a real team where the screen needs one.
- Review with the `pr-review` skill; full review by a fresh agent for database, sign-in, emails, `/admin`, `scripts/`, public routes. Claude merges after Ready to merge and green checks; stops on `needs-brett`.
- Database: migrations safe to run twice; Claude runs the SQL after merge with the connector and shows it in the reply.
- Migrating old screens to the controls goes one app section per PR with before and after screenshots, never one sweep.

## 6. The checklist a PR review asks
- Does it use `ui/` controls, with no hand-rolled button, tab or segmented classes? Is any new variant in the registry?
- Tokens only? Touch targets 44px? Both themes? `loading.tsx`?
- Is the decision record updated if a one-way choice was made?
- Does the PR body have a "Design system" section (what it added, registry entries, `ui:audit` before and after, Admin → Design system screenshots in both themes)? Is anything on the screen drawn by hand that the system already has (a mark, a bar, a tag)?
- If a design board exists for the screen (the Progress canvas, say), did you put a screenshot of the built page beside the board at 1440 and 390 and fix every difference, or list the ones kept on purpose?
- Does the PR body match the diff, with the SQL if there is any?

## 7. Adding to the design system
Use this when a design needs a colour, control, mark, chart piece or state the system lacks (the Progress restructure, 2026-12, added skill colours, progress marks, a disclosure, minutes bars and a status tag).
1. **Look first.** Check `tokens.json`, `registry.ts` and Admin → Design system. If something close exists, extend it with a variant instead of adding a second one.
2. **Tokens before pieces.** A new colour is a token in `design-system/tokens.json` with a light and a dark value and a `usage` line, then `npm run ds:sync`. Never a hex in a component or a chart. Check contrast in both themes (text on a fill 4.5:1, fills against the page 3:1).
3. **A colour has one meaning.** Status colours (`good-text` = on pace, `warn-text` = behind, `flag-100` = error, `rink-100` = primary action) are not reused as category colours. A set of category colours (skills, roles) stays out of those hues and never carries meaning by colour alone: the label or the number is always there too.
4. **Ratings use pips, quantities may use bars** (design log, 2026-10-12 and decision 0076). Don't draw a rating as a bar or a quantity as pips.
5. **One definition per mark.** A mark that appears on more than one screen (a goal flag, a pace tick, an average dot) is one component with one legend. Cascade a change by editing the component, not each screen.
6. **Register it in the same PR.** `registry.ts` entry with its states, a demo in Admin → Design system in both themes, a 390px check, and the audit numbers (`npm run ui:audit`) not going up. The Admin demo page is under `/admin`, so the PR gets a full review.
7. **Write it down.** Decision record for the one-way part (a token name, a rule), a line in the design decisions log, and the Design system alignment plan if it opens or closes a phase.
8. **Pieces arrive with the PR that first uses them**, not as an unused library, except tokens and decisions, which can go first when later PRs share them.

## Audit
`npm run check` runs `npm run ui:audit -- --check`, a ratchet: a file may not have more hand-written filled-button, outline-pill or text/quiet-button class strings than `scripts/ui-audit-baseline.json` allows (what is left: badges, a demo, chips and groups, and a few in-line controls with extra layout classes). The audit catches the common shapes only (a `min-h-9/10/11` text link with a hover underline or fill), so reviewers still look for the rest. Text and quiet actions use `kind: 'text'` / `'quiet'`, tight toolbar controls use `size: 'compact'` (40px). Never raise the baseline to get a PR through: use `Button`, `LinkButton` or `buttonClass`, or add a variant to `registry.ts`.

`npm run ui:audit` counts hand-written filled buttons, bare `<button>` elements and hand-written tabs outside `src/components/ui/`, by section. Each migration PR quotes the section's before and after numbers. Before the migrations (2026-12-13): 71 files, 69 filled-button class strings, 312 bare buttons. After the migrations (same day): 59 files, 9 filled strings and 8 outline strings, 281 bare buttons. After the quiet and compact pass (same day): 9 filled, 3 outline and 5 text strings; many bare buttons are legitimate chips, toggles and drawer controls, reviewed per section rather than all replaced. Reviewers watch for any edit that raises a number in `scripts/ui-audit-baseline.json`.
