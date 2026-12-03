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
];
