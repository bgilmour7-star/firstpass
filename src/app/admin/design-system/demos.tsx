'use client';

import { useState } from 'react';
import { Chip } from '@/components/ui/chip';
import { Segmented } from '@/components/ui/segmented';
import { Stepper } from '@/components/ui/stepper';

// Live examples for Admin → Design system: the real components, with state so they can be tried.

const ICE = [
  ['half', 'Half ice'],
  ['full', 'Full ice'],
  ['varies', 'It changes'],
] as const;

export function SegmentedDemo() {
  const [a, setA] = useState<(typeof ICE)[number][0]>('half');
  const [b, setB] = useState<(typeof ICE)[number][0]>('full');
  return (
    <div className="flex flex-wrap items-end gap-6">
      <div className="flex flex-col gap-1">
        <span className="text-xs font-medium text-ink-200">md (settings, setup)</span>
        <Segmented label="Usual ice" options={ICE} value={a} onChange={setA} />
      </div>
      <div className="flex flex-col gap-1">
        <span className="text-xs font-medium text-ink-200">sm (admin forms)</span>
        <Segmented size="sm" label="Usual ice" options={ICE} value={b} onChange={setB} />
      </div>
    </div>
  );
}

export function ChipDemo() {
  const [on, setOn] = useState<string[]>(['u7']);
  return (
    <div className="flex flex-wrap items-end gap-6">
      <div className="flex flex-col gap-1">
        <span className="text-xs font-medium text-ink-200">Choose several (checkbox)</span>
        <span className="flex flex-wrap gap-2">
          {['U5', 'U7', 'U9'].map((g) => (
            <Chip key={g} checked={on.includes(g.toLowerCase())} onChange={(c) => setOn(c ? [...on, g.toLowerCase()] : on.filter((x) => x !== g.toLowerCase()))}>
              {g}
            </Chip>
          ))}
        </span>
      </div>
      <div className="flex flex-col gap-1">
        <span className="text-xs font-medium text-ink-200">A filter that is a page (link)</span>
        <span className="flex flex-wrap gap-2">
          <Chip href="#controls" on>
            All
          </Chip>
          <Chip href="#controls" on={false}>
            Favourites
          </Chip>
        </span>
      </div>
    </div>
  );
}

export function StepperDemo() {
  const [m, setM] = useState(8);
  const [n, setN] = useState(4);
  const [k, setK] = useState(60);
  return (
    <div className="flex flex-wrap items-end gap-6">
      <div className="flex flex-col gap-1">
        <span className="text-xs font-medium text-ink-200">sm (inside a row)</span>
        <Stepper size="sm" label="" value={m} min={1} max={60} onChange={setM} />
      </div>
      <div className="flex flex-col gap-1">
        <span className="text-xs font-medium text-ink-200">md, minutes (a panel)</span>
        <Stepper label="min" value={m} min={1} max={60} onChange={setM} />
      </div>
      <div className="flex flex-col gap-1">
        <span className="text-xs font-medium text-ink-200">lg, a count (a dialog, settings)</span>
        <Stepper size="lg" label="" name="Sharks" value={n} min={0} max={20} onChange={setN} />
      </div>
      <div className="flex flex-col gap-1">
        <span className="text-xs font-medium text-ink-200">lg, with a unit</span>
        <Stepper size="lg" label="min" value={k} min={20} max={120} onChange={setK} />
      </div>
    </div>
  );
}
