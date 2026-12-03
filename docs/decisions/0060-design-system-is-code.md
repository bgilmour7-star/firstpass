# 0060 · The design system is code; canvases iterate on it

Date: 2026-12-03 · Decided by: Brett · Related: the tokens and RinkDiagram rule in `CLAUDE.md` (`npm run ds:sync`)

## Context
Shared controls grew as copies. The repo had two `Segmented`, three `Chip`, two `Pill` and two `Stepper` components, and new screens added more (a hand-rolled None/Some/Main control, a type pill, a second − / + style). Nothing stops a new variant, and `design-system/` holds only tokens and the rink diagram, so there is no component library to pull from.

## Decision
- **The code is the source of truth** for components, as it already is for tokens. Shared controls live in `src/components/ui/`, one file per component, with a registry that lists each one, its variants and when to use it.
- **Design canvases start from the design system and iterate on it.** A canvas uses the existing components and tokens. When an iteration is liked, it is published back: the change is made in `src/components/ui/` (and the registry), and the system is updated. A canvas never defines a one-off version of something the system already has.
- **Admin → Design system** publishes the registry: each component rendered live with its variants, the tokens, and a line on when to use it. It reads from the registry, so it can't drift from the code.
- **A check enforces it.** `npm run check` fails when a component with a shared name (Stepper, Segmented, Pill, Chip, Select and so on) is defined outside `src/components/ui/`. A short allowlist covers real exceptions, each with a reason. The PR review skill asks "does this use `ui/`, and is any new variant in the registry?"

## Why
- A new variant should cost a decision, not a copy-paste. The check makes the system the cheap path.
- Code as the source means the admin page, the app and the canvases cannot disagree.

## Consequences
- First, merge the existing duplicates into `ui/` (one PR), then add the check, then the admin page.
- Canvases need the tokens and components in a form they can load. `design-system/bundle.css` already does this for tokens; how components reach a canvas is open.

## Revisit when
- The registry goes stale in practice (the check is bypassed through the allowlist more than rarely), or canvases can't consume the components without copying them.
