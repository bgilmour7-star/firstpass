'use client';

import { useState } from 'react';
import { Rink } from '@/components/ds';
import { Segmented } from '@/components/ui/segmented';
import { levelCount, levelOf, type Drill } from '@/lib/drills/schema';

// A drill's levels as a switcher, like picking a colour on a product: one rink that swaps with the
// level, instead of every level's diagram side by side (decision 0049).
export function LevelSwitcher({ drill: d }: { drill: Drill }) {
  const count = levelCount(d);
  const [n, setN] = useState(1);
  const l = levelOf(d, n);
  return (
    <div className="flex flex-col gap-3">
      <Segmented block label="Level" options={Array.from({ length: count }, (_, i) => [String(i + 1), `Level ${i + 1}`] as const)} value={String(n)} onChange={(v) => setN(Number(v))} />
      <Rink spec={l.diagram} title={`${d.funName} level ${l.n}`} className="rounded-sm border border-border-100" />
      <div className="flex flex-col gap-1" aria-live="polite">
        <b className="text-sm">{l.name}</b>
        <span className="text-sm text-ink-200">{l.n === 1 ? 'The drill as written.' : `Adds: ${l.adds}`}</span>
      </div>
    </div>
  );
}
