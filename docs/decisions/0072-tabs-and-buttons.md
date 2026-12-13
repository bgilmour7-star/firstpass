# 0072 · Tabs and buttons: two tab patterns, five button kinds

Date: 2026-12-13 · Decided by: Brett (approved the "Tabs and buttons" artboard on the Season goals canvas) · Extends: 0060 · Changes: 0060's Segmented look

## Context
The audit (2026-12-13) found no shared button: about 324 raw `<button>`s, the same filled blue written six ways, heights
scattered across `min-h-9` to `h-[52px]`, and `bg-ink-100` used as a second primary. Tabs came in four looks: white-on-grey
`Segmented`, blue `LevelSwitcher`, dark compact pills, outline pills (Progress), plus underlined admin tabs.

## Decision
**Tabs, two jobs, two components.**
- `Segmented` switches the view of the same content in place (drill levels, usual ice). Selected is filled blue. `block` makes it full width.
- `Tabs` moves between sibling pages (Progress: Latest report, Over the season, Goals). Underlined links, current has `aria-current`. Pills are never used as tabs.
- `Chip` stays for filters and multi-choice (0060).

**Buttons, five kinds, one pill shape.** `Button` for actions, `LinkButton` for links that look like buttons (both use `buttonClass`).
- Primary: filled blue. One per screen.
- Secondary: outline. Everything else.
- Accent: filled whistle orange. Sparing (Add drill), as the design system README says.
- Text: blue, underlined on hover, for navigation.
- Destructive: outline in the warning colour. Never filled.
- Sizes: `md` 44px (default, the phone minimum), `lg` 48px (the one main action of a screen or dialog). Nothing smaller on phones.
- Disabled drops opacity (`--opacity-disabled`). Focus uses the design-system ring.
- **Icons:** optional, left of the label, decoration only (`aria-hidden`). The words always carry the meaning. Icon-only controls are a separate component with an `aria-label`.

## Update (2026-12-13, later): quiet and compact
The leftovers after the migrations were real roles, so they are now variants, not one-offs: **quiet** (grey text, no border, for the dismiss beside a primary: "Keep as is", "Not yet") and a **compact** size (40px, 13px type) for toolbars and dense rows where 44px breaks the layout (the plan bar, chip rows). Compact is never used for the one main action of a screen, and a control that only exists on a phone stays 44px.

## Update (2026-12-13, last)
Text buttons underline on hover only. A month picker (same page, other month) is a `Segmented`, not `Tabs`: the Progress month picker is `MonthPicker`, a thin client wrapper that navigates on change.

## Rollout
Primitives and registry first, then one PR per section of the app replaces the raw class strings (plan: "Firstpass design system alignment plan"), then a check fails on a raw filled-blue button outside `ui/`.

## Revisit when
A third filled colour or a fourth tab look is wanted, which means the five kinds are not enough.
