'use client';

import { useState } from 'react';
import { Button, LinkButton } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { Segmented } from '@/components/ui/segmented';
import { Stepper } from '@/components/ui/stepper';
import { Tabs } from '@/components/ui/tabs';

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

const DOT = <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>;

export function ButtonDemo() {
  const row = 'flex flex-wrap items-center gap-3';
  return (
    <div className="flex flex-col gap-4">
      <div className={row}>
        <Button>Save goals</Button>
        <Button kind="secondary">Play for the kids</Button>
        <Button kind="accent">Add drill</Button>
        <Button kind="text">Suggest a change</Button>
        <Button kind="quiet">Keep as is</Button>
        <Button kind="destructive">Remove goal</Button>
        <Button disabled>Saving…</Button>
      </div>
      <div className={row}>
        <Button size="lg">Check in</Button>
        <Button kind="secondary" size="compact">Rink-side</Button>
        <Button kind="secondary" icon={DOT}>Add a goal</Button>
        <LinkButton href="/admin/design-system" kind="secondary">A link that looks like a button</LinkButton>
      </div>
    </div>
  );
}

export function TabsDemo() {
  return (
    <div className="flex max-w-xl flex-col gap-2">
      <Tabs label="Example" current="monthly" tabs={[{ id: 'monthly', href: '#', label: 'Monthly' }, { id: 'season', href: '#', label: 'Season' }]} />
      <Tabs label="Example with counts" current="all" tabs={[{ id: 'all', href: '#', label: 'All', count: 24 }, { id: 'open', href: '#', label: 'Open', count: 3 }]} />
    </div>
  );
}

const LV = [['1', 'Level 1'], ['2', 'Level 2'], ['3', 'Level 3']] as const;
export function SegmentedBlockDemo() {
  const [v, setV] = useState<(typeof LV)[number][0]>('1');
  return (
    <div className="max-w-md">
      <span className="text-xs font-medium text-ink-200">block (full width)</span>
      <Segmented block label="Level" options={LV} value={v} onChange={setV} />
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
      <div className="flex flex-col gap-1">
        <span className="text-xs font-medium text-ink-200">A filter you can take off (removable)</span>
        <Chip clearHref="#controls">Shooting</Chip>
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
