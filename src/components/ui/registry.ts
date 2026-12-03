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
    name: 'Segmented',
    file: 'src/components/ui/segmented.tsx',
    use: 'Pick one of a few options as one pill row: usual ice, part of the practice, effort, format.',
    states: ['md (settings, setup)', 'sm (admin forms)', 'selected', 'focus-visible'],
  },
  {
    name: 'Chip',
    file: 'src/components/ui/chip.tsx',
    use: 'A small pill you choose: a checkbox chip (several allowed) or a link chip (a filter that is a page).',
    states: ['off', 'selected (filled ink)', 'focus-visible'],
  },
  {
    name: 'Stepper',
    file: 'src/components/ui/stepper.tsx',
    use: 'One outlined − value + control: minutes, skaters in a group, coaches, gear counts.',
    states: ['sm (inside a row)', 'md (a panel)', 'lg (a dialog, settings)', 'at its minimum or maximum (that side disabled)'],
  },
];
