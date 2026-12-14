import type { Attribute } from '@/lib/progress/levels';
import { FOCUS_ATTRIBUTES } from '@/lib/drills/schema';
import { SKILL_FILL } from './skill-colours';

/**
 * One practice's drill minutes by skill as a stacked bar (decision 0076): fixed skill order, minutes inside each piece.
 * With `only` set, the other skills are greyed so the one being looked at stands out.
 */
export function StackedMinutes({ bySkill, only }: { bySkill: Record<Attribute, number>; only?: Attribute | null }) {
  const parts = FOCUS_ATTRIBUTES.filter((a) => bySkill[a] > 0);
  const label = parts.map((a) => `${a} ${bySkill[a]} minutes`).join(', ') || 'No drill minutes';
  if (!parts.length) return <span className="block h-8 rounded-md bg-surface-200" role="img" aria-label={label} />;
  return (
    <span className="flex h-8 gap-0.5 overflow-hidden rounded-md" role="img" aria-label={label}>
      {parts.map((a) => (
        <span key={a} className={`flex min-w-[22px] items-center justify-center font-mono text-[11px] ${only && only !== a ? 'bg-surface-300 text-ink-200' : SKILL_FILL[a]}`} style={{ flexGrow: bySkill[a], flexBasis: 0 }}>
          {bySkill[a]}
        </span>
      ))}
    </span>
  );
}
