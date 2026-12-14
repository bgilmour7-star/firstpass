/** A quantity as a bar (decision 0076: bars for quantities, pips for ratings). `max` is the shared scale, so rows compare. `warn` marks a skill that is behind its goal. */
export function MinutesBar({ minutes, max, label, warn = false }: { minutes: number; max: number; label: string; warn?: boolean }) {
  const pct = max > 0 ? Math.max(minutes > 0 ? 2 : 0, Math.round((minutes / max) * 100)) : 0;
  return (
    <span className="block h-2.5 rounded-full bg-surface-200" role="img" aria-label={label}>
      <span className={`block h-full rounded-full ${warn ? 'bg-warn-text' : 'bg-rink-100'}`} style={{ width: `${pct}%` }} />
    </span>
  );
}
