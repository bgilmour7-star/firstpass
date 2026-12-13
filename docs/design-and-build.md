# Design and build: how we work

The one page a new chat reads before it designs or builds UI. It says where each rule lives and what to do, so a
decision made once is followed every time. `CLAUDE.md` links here. When a rule changes, change it here and in the
decision record, in the same PR.

## 1. Where things live (source of truth)
| What | Where | Rule |
|---|---|---|
| Colours, type, spacing, radius | `design-system/tokens.json` → `npm run ds:sync` | Tokens only (`bg-surface-200`, `text-ink-200`). No raw colours outside emails. |
| Shared controls | `src/components/ui/` + `registry.ts` | Code is the source of truth (0060). Use the control; don't copy its classes. |
| Live catalogue | Admin → Design system | Renders from the registry, both themes. Look here first. |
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
3. Don't build until Brett says the design is right.
4. When he approves: write or update the decision record, add or change the control in `ui/` and the registry, then build the screen from it.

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
- Does the PR body match the diff, with the SQL if there is any?

## Audit
`npm run check` runs `npm run ui:audit -- --check`, a ratchet: a file may not have more hand-written filled-button, outline-pill or text/quiet-button class strings than `scripts/ui-audit-baseline.json` allows (what is left: badges, a demo, chips and groups, and a few in-line controls with extra layout classes). The audit catches the common shapes only (a `min-h-9/10/11` text link with a hover underline or fill), so reviewers still look for the rest. Text and quiet actions use `kind: 'text'` / `'quiet'`, tight toolbar controls use `size: 'compact'` (40px). Never raise the baseline to get a PR through: use `Button`, `LinkButton` or `buttonClass`, or add a variant to `registry.ts`.

`npm run ui:audit` counts hand-written filled buttons, bare `<button>` elements and hand-written tabs outside `src/components/ui/`, by section. Each migration PR quotes the section's before and after numbers. Before the migrations (2026-12-13): 71 files, 69 filled-button class strings, 312 bare buttons. After the migrations (same day): 59 files, 9 filled strings and 8 outline strings, 281 bare buttons. After the quiet and compact pass (same day): 9 filled, 3 outline and 5 text strings; many bare buttons are legitimate chips, toggles and drawer controls, reviewed per section rather than all replaced. Reviewers watch for any edit that raises a number in `scripts/ui-audit-baseline.json`.
