/**
 * The shared controls (decision 0060). One entry per component or surface in `src/components/ui/`,
 * with the states it has. Admin → Design system renders from this list, and `npm run check` will
 * fail on a shared name defined anywhere else. Add to this file in the same PR as the control.
 */
export type UiEntry = { name: string; file: string; use: string; states: string[] };

export const UI_REGISTRY: UiEntry[] = [
  {
    name: 'RowCard',
    file: 'src/components/ui/row-card.ts',
    use: 'A tappable row that holds a drill: plan builder rows, Next practice drills.',
    states: ['rest', 'hover (pointer)', 'selected', 'focus-visible (design-system focus ring)'],
  },
  {
    name: 'NextUpCard',
    file: 'src/components/ui/next-up-card.tsx',
    use: 'The one "do this next" card: Home\'s Next up (check in, score a round, make a plan) and the check-in prompt at the top of a plan.',
    states: ['default', 'phone (stacked)'],
  },
  {
    name: 'Button',
    file: 'src/components/ui/button.tsx',
    use: 'Every filled, outlined or text button, and links that look like one (LinkButton). One primary per screen; Secondary for the rest; Accent sparingly; Text to navigate; Quiet for the low-key dismiss next to a primary (Keep as is); Destructive in the warning colour, never filled. Compact (40px) only for toolbars and dense rows.',
    states: ['primary', 'secondary', 'accent', 'text', 'quiet', 'destructive', 'compact (40px), md (44px) and lg (48px)', 'with icon', 'disabled', 'focus-visible'],
  },
  {
    name: 'Tabs',
    file: 'src/components/ui/tabs.tsx',
    use: 'Move between sibling pages of one section (Progress: Monthly, Season). Underlined links, the current one is aria-current.',
    states: ['current', 'other', 'with count', 'scrolls sideways when narrow', 'focus-visible'],
  },
  {
    name: 'Segmented',
    file: 'src/components/ui/segmented.tsx',
    use: 'Switch the view of the same content in place, or pick one of a few options: drill levels, usual ice, part of the practice, effort, format. Selected is filled blue.',
    states: ['md (44px)', 'sm (admin forms)', 'block (full width, equal segments)', 'selected', 'focus-visible'],
  },
  {
    name: 'Chip',
    file: 'src/components/ui/chip.tsx',
    use: 'A small pill you choose: a checkbox chip (several allowed) or a link chip (a filter that is a page).',
    states: ['off', 'selected (filled ink)', 'removable (filled ink with a ×, a link that clears the filter)', 'focus-visible'],
  },
  {
    name: 'Stepper',
    file: 'src/components/ui/stepper.tsx',
    use: 'One outlined − value + control: minutes, skaters in a group, coaches, gear counts.',
    states: ['sm (inside a row)', 'md (a panel)', 'lg (a dialog, settings)', 'at its minimum or maximum (that side disabled)'],
  },
  {
    name: 'Progress marks',
    file: 'src/components/progress/marks.tsx',
    use: 'The five-slot scale for a skill on Progress, with one meaning per mark everywhere: blue dot is the team average now, black tick is where the goal needs it now, flag is the season goal. Tiles carry the counts and the marks sit on them, as in the Progress report canvas. One legend (MarksLegend) and a 1 to 5 header (ScaleHeader) above the list.',
    states: ['average only', 'with a season goal', 'goal reached or past its date (no tick)'],
  },
  {
    name: 'Disclosure',
    file: 'src/components/progress/disclosure.tsx',
    use: 'A closed-by-default section under a row, such as "Skill groups (3)". Native details: keyboard and no-script safe. 44px target.',
    states: ['closed', 'open', 'focus-visible'],
  },
  {
    name: 'MinutesBar',
    file: 'src/components/progress/minutes-bar.tsx',
    use: 'A quantity as a bar, on a shared scale so rows compare (drill minutes). Ratings use pips, not bars (decision 0076).',
    states: ['0 minutes (empty)', 'some', 'the most (full width)'],
  },
  {
    name: 'MinutesGrid',
    file: 'src/components/progress/minutes-grid.tsx',
    use: 'Drill minutes by skill and month on one shared scale (darker is more). Up to eight months scroll sideways with the skill column fixed, opening on the latest; a month with no counted practice shows a dash.',
    states: ['some minutes', 'zero minutes in a counted month', 'no practices counted (dash)', 'scrolls sideways when narrow', 'focus-visible'],
  },
  {
    name: 'Status tag',
    file: 'src/components/progress/status-tag.tsx',
    use: 'A small read-only label about an item’s state, such as "Skipped at check-in". Dashed outline, so it never reads as a button or a filled status. Not a control (decision 0060).',
    states: ['default'],
  },
  {
    name: 'Stacked minutes',
    file: 'src/components/progress/stacked-minutes.tsx',
    use: 'One practice’s drill minutes by skill as a stacked bar: fixed skill order, minutes inside each piece, skill colours (decision 0076). Pass `only` to grey the other skills. The skill is always named in a legend nearby.',
    states: ['all skills', 'one skill (others greyed)', 'no minutes'],
  },
];
