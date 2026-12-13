/**
 * Segmented: switch the view of the same content in place, as one pill row (Half ice · Full ice · It changes;
 * Level 1 · 2 · 3). The selected one is filled blue (decision 0072; it replaces 0060's white-on-grey and the
 * separate level switcher). `md` is the default (44px); `sm` is the denser one for admin forms. `block` stretches it
 * across its container with equal segments. To move between pages, use Tabs. It is a radio group: one option is
 * selected, arrow keys are the browser's.
 */
export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
  size = 'md',
  block = false,
}: {
  label: string;
  /** [value, words shown] pairs, in order. */
  options: readonly (readonly [T, string])[];
  value: T | undefined;
  onChange: (v: T) => void;
  size?: 'md' | 'sm';
  block?: boolean;
}) {
  const sm = size === 'sm';
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={`rounded-full border border-border-100 bg-surface-200 ${block ? 'grid w-full gap-0.5' : 'inline-flex w-fit max-w-full flex-wrap gap-0.5'} ${sm ? 'p-[3px]' : 'p-1'}`}
      style={block ? { gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` } : undefined}
    >
      {options.map(([v, l]) => (
        <button
          key={v}
          type="button"
          role="radio"
          aria-checked={value === v}
          onClick={() => onChange(v)}
          className={`rounded-full text-sm ${sm ? 'min-h-9 px-4' : 'min-h-11 px-5'} ${value === v ? 'bg-rink-100 font-semibold text-surface-100' : 'font-medium text-ink-100 hover:bg-surface-300'}`}
        >
          {l}
        </button>
      ))}
    </div>
  );
}
