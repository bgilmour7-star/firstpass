/**
 * Stepper: one outlined − value + control. Minutes by default; pass `name` to count something else
 * (skaters in a group, coaches on the ice). Decision 0060: the only stepper, so a count looks and
 * reads the same in a dialog, a side panel and Team settings.
 * Sizes: `sm` inside a row, `md` in a panel, `lg` where a thumb has to hit it.
 */
export function Stepper({ value, min, max, label, onChange, size = 'md', name, step = 1, decimals = 0 }: { value: number; min: number; max: number; label: string; onChange: (n: number) => void; size?: 'sm' | 'md' | 'lg'; name?: string; /** How much one tap moves it (0.5 for a goal score). */ step?: number; /** Digits after the point shown (1 for a score). */ decimals?: number }) {
  const b = size === 'lg' ? 'h-12 w-11' : size === 'sm' ? 'h-8 w-8' : 'h-10 w-10';
  return (
    <div className="inline-flex w-max items-center rounded-full border border-border-100 bg-surface-100" role="group" aria-label={name ?? `Minutes (${label})`}>
      <button type="button" aria-label={name ? `Fewer ${name}` : 'One minute less'} disabled={value <= min} onClick={() => onChange(Math.max(min, Math.round((value - step) * 100) / 100))} className={`${b} rounded-full text-lg hover:bg-surface-200 disabled:opacity-30`}>
        −
      </button>
      <span className={`${size === 'sm' ? 'min-w-6' : 'min-w-14'} whitespace-nowrap text-center font-mono text-sm`}>
        {value.toFixed(decimals)}
        {label && <span className="text-ink-200"> {label}</span>}
      </span>
      <button type="button" aria-label={name ? `More ${name}` : 'One minute more'} disabled={value >= max} onClick={() => onChange(Math.min(max, Math.round((value + step) * 100) / 100))} className={`${b} rounded-full text-lg hover:bg-surface-200 disabled:opacity-30`}>
        +
      </button>
    </div>
  );
}
