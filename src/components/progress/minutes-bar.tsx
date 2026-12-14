/** A quantity as a bar (decision 0076: bars for quantities, pips for ratings). `max` is the shared scale, so rows compare. */
export function MinutesBar({ minutes, max, label }: { minutes: number; max: number; label: string }) {
  const pct = max > 0 ? Math.max(minutes > 0 ? 2 : 0, Math.round((minutes / max) * 100)) : 0;
  return (
    <span className="block h-3 rounded-full bg-surface-200" role="img" aria-label={label}>
      <span className="block h-full rounded-full bg-ink-200" style={{ width: `${pct}%` }} />
    </span>
  );
}
