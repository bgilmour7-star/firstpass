import type { Attribute } from '@/lib/progress/levels';
import { FOCUS_ATTRIBUTES } from '@/lib/drills/schema';
import { SKILL_FILL } from './skill-colours';

/**
 * One practice's drill minutes by skill as a stacked bar (decision 0076): fixed skill order, minutes inside each piece.
 * With `max` set, the bar is drawn on a scale shared with the other practices, so a longer bar is more drill minutes.
 * With `only` set, the other skills are greyed so the one being looked at stands out. `titles` is the drills behind each piece, shown on hover.
 */
export function StackedMinutes({ bySkill, only, max, titles }: { bySkill: Record<Attribute, number>; only?: Attribute | null; max?: number; titles?: Partial<Record<Attribute, string>> }) {
  const parts = FOCUS_ATTRIBUTES.filter((a) => bySkill[a] > 0);
  const label = parts.map((a) => `${a} ${bySkill[a]} minutes`).join(', ') || 'No drill minutes';
  if (!parts.length) return <span className="block h-9 rounded-md bg-surface-200" role="img" aria-label={label} />;
  const total = parts.reduce((n, a) => n + bySkill[a], 0);
  const width = max && max >= total ? `${(total / max) * 100}%` : '100%';
  return (
    <span className="flex h-9 gap-0.5 overflow-hidden rounded-md" style={{ width }} role="img" aria-label={label}>
      {parts.map((a) => (
        <span key={a} title={titles?.[a] ?? `${a} ${bySkill[a]} min`} className={`flex min-w-[22px] items-center px-2 font-mono text-xs ${only && only !== a ? 'bg-surface-300 text-ink-200' : SKILL_FILL[a]}`} style={{ flexGrow: bySkill[a], flexBasis: 0 }}>
          {bySkill[a]}
        </span>
      ))}
    </span>
  );
}
