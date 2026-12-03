/**
 * Segmented: pick one of a few options, as one pill row (Half ice · Full ice · It changes).
 * Decision 0060: the only segmented control. `md` is the default (settings, setup); `sm` is the denser
 * one for admin forms. It is a radio group: one option is selected, arrow keys are the browser's.
 */
export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
  size = 'md',
}: {
  label: string;
  /** [value, words shown] pairs, in order. */
  options: readonly (readonly [T, string])[];
  value: T | undefined;
  onChange: (v: T) => void;
  size?: 'md' | 'sm';
}) {
  const sm = size === 'sm';
  return (
    <div role="radiogroup" aria-label={label} className={`inline-flex w-fit max-w-full flex-wrap rounded-full bg-surface-300 ${sm ? 'p-[3px]' : 'gap-1 p-1'}`}>
      {options.map(([v, l]) => (
        <button
          key={v}
          type="button"
          role="radio"
          aria-checked={value === v}
          onClick={() => onChange(v)}
          className={`rounded-full text-sm ${sm ? 'min-h-9 px-4' : 'h-10 px-[18px]'} ${value === v ? 'bg-surface-100 font-semibold text-ink-100 shadow-sm' : 'font-medium text-ink-200 hover:text-ink-100'}`}
        >
          {l}
        </button>
      ))}
    </div>
  );
}
