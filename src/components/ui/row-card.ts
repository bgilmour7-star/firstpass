/**
 * RowCard surface: the one rest / hover / selected treatment for a tappable row that holds a drill
 * (plan builder rows, Next practice's drill list). Decision 0060: shared controls live in `ui/`.
 *
 * - rest: nothing added (a list with dividers) or the hairline the row already has (`outlined`).
 * - hover (pointer devices): a faint fill and a 1px `border-100` edge. Never a shadow: the design
 *   system keeps shadows for things that have left the page.
 * - selected: a 2px `rink-100` edge on a faint fill. Hover does not change it.
 *
 * The edge is an inset box-shadow, not a border or outline, so it is drawn by the card itself on
 * all four sides, the row never changes size, and a divider can't sit on top of it (dividers hide
 * next to a hovered or selected row: see `.blk` in globals.css).
 *
 * `from` is where the card treatment starts: `lg` for rows that are plain list items on a phone.
 * Class names are written out in full so Tailwind can see them.
 */
export function rowCard(selected: boolean, opts: { from?: 'all' | 'lg'; outlined?: boolean } = {}): string {
  const { from = 'all', outlined = false } = opts;
  const lg = from === 'lg';
  const transition = lg ? 'lg:transition-[background-color,box-shadow] lg:duration-100' : 'transition-[background-color,box-shadow] duration-100';
  if (selected) {
    // On a bordered row the border already is 1px of the edge, so the inset ring adds the other 1px.
    const ring = outlined
      ? lg ? 'lg:border-rink-100 lg:shadow-[inset_0_0_0_1px_var(--rink-100)]' : 'border-rink-100 shadow-[inset_0_0_0_1px_var(--rink-100)]'
      : lg ? 'lg:shadow-[inset_0_0_0_2px_var(--rink-100)]' : 'shadow-[inset_0_0_0_2px_var(--rink-100)]';
    return `${transition} bg-surface-200/60 ${ring}`;
  }
  const hover = outlined
    ? lg ? 'lg:hover:bg-surface-200/50' : 'hover:bg-surface-200/50'
    : lg ? 'lg:hover:bg-surface-200/50 lg:hover:shadow-[inset_0_0_0_1px_var(--border-100)]' : 'hover:bg-surface-200/50 hover:shadow-[inset_0_0_0_1px_var(--border-100)]';
  return `${transition} ${hover}`;
}
