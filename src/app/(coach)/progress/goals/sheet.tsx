'use client';

import { useCallback, useRef, useState, useTransition } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Drawer } from '@/components/drawer';
import { Button } from '@/components/ui/button';
import { Stepper } from '@/components/ui/stepper';
import { ATTRIBUTES, type Attribute } from '@/lib/progress/levels';
import { firstTarget, gapWords, MAX, MIN, STEP } from '@/lib/progress/goal-target';
import { saveGoals } from '../actions';

type Group = { name: string; score: number | null };
type Existing = { attribute: Attribute; targetScore: number; byDate: string };

/**
 * The goals edit sheet (decisions 0071, 0072): every skill in one list, one season-end date, one save.
 * It opens over the overview from `?edit=1` (so Back closes it) and a row can start open from `?skill=`.
 */
export function GoalsSheet({
  levels,
  now,
  groups,
  existing,
  defaultDate,
  focus,
}: {
  levels: Record<Attribute, readonly string[]>;
  now: Record<Attribute, number | null>;
  groups: Record<Attribute, Group[]>;
  existing: Existing[];
  defaultDate: string;
  focus: Attribute | null;
}) {
  const router = useRouter();
  const pathname = usePathname();
  // Closing returns to the same page without the sheet's own parameters, so an older month stays open.
  const params = useSearchParams();
  const keep = new URLSearchParams(params);
  keep.delete('edit');
  keep.delete('skill');
  keep.delete('scored');
  const path = keep.size ? `${pathname}?${keep}` : pathname;
  const saved = Object.fromEntries(existing.map((g) => [g.attribute, g.targetScore])) as Partial<Record<Attribute, number>>;
  const [draft, setDraft] = useState<Partial<Record<Attribute, number | null>>>(() => {
    const d: Partial<Record<Attribute, number | null>> = { ...saved };
    if (focus && d[focus] == null && now[focus] != null) d[focus] = firstTarget(now[focus]);
    return d;
  });
  const [date, setDate] = useState(existing[0]?.byDate ?? defaultDate);
  const [open, setOpen] = useState<Attribute | null>(focus);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Vancouver' });

  // Opening from "Add a goal" seeds a draft, so "changed" is measured from what the sheet opened with.
  const [initial] = useState(draft);
  const changed = ATTRIBUTES.filter((a) => (draft[a] ?? null) !== (initial[a] ?? null));
  const dateChanged = existing.length > 0 && date !== existing[0].byDate;
  const dirty = changed.length > 0 || dateChanged;
  // Stable, so the drawer doesn't move focus back to Close each time a stepper changes the draft.
  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;
  const close = useCallback(() => {
    if (dirtyRef.current && !window.confirm('Close without saving your changes?')) return;
    router.replace(path);
  }, [router, path]);
  const save = () =>
    start(async () => {
      setError(null);
      if (date <= today) return setError('Pick an end date after today.');
      // Every goal on the sheet goes with the one date, so a retry after a failure is safe and the dates never end up mixed.
      const goals = ATTRIBUTES.flatMap((a) => (draft[a] != null ? [{ attribute: a, targetScore: draft[a] as number }] : []));
      const remove = ATTRIBUTES.filter((a) => draft[a] == null && saved[a] != null);
      const r = await saveGoals({ goals, byDate: date, remove });
      if (!r.ok) return setError(r.error);
      router.replace(path);
      router.refresh();
    });
  const startAll = () => setDraft((d) => Object.fromEntries(ATTRIBUTES.map((a) => [a, d[a] ?? firstTarget(now[a])])) as typeof d);
  const count = changed.length + (dateChanged && changed.length === 0 ? 1 : 0);

  return (
    <Drawer
      title="Season goals"
      onClose={close}
      footer={
        <>
          <span aria-live="polite" className="mr-auto text-sm text-ink-200">
            {dirty ? `${count} to save` : ''}
          </span>
          <Button kind="secondary" onClick={close}>
            Cancel
          </Button>
          <Button onClick={save} disabled={pending || !dirty}>
            {pending ? 'Saving…' : 'Save goals'}
          </Button>
        </>
      }
    >
      <p className="text-sm leading-6 text-ink-200">Goals start from your latest report. A goal at or below the score means keep it there.</p>
      <label className="mt-4 flex flex-col gap-1 text-sm font-medium">
        Season ends
        <input type="date" value={date} min={today} onChange={(e) => setDate(e.target.value)} className="min-h-11 w-fit rounded-lg border border-border-200 bg-surface-100 px-3 font-mono text-sm" />
      </label>
      {existing.length === 0 && (
        <Button kind="text" onClick={startAll} className="mt-3 -ml-2">
          Start every skill one level up
        </Button>
      )}
      {error && (
        <p role="alert" className="mt-3 rounded-lg bg-surface-200 px-3 py-2 text-sm text-warn-text">
          {error}
        </p>
      )}
      <ul className="mt-3">
        {ATTRIBUTES.map((a) => {
          const n = now[a];
          const t = draft[a] ?? null;
          const isOpen = open === a;
          return (
            <li key={a} className="border-t border-border-100 py-2.5">
              <div className="flex min-h-11 items-center gap-3">
                <button type="button" onClick={() => setOpen(isOpen ? null : a)} aria-expanded={isOpen} className="flex min-h-11 min-w-0 flex-1 flex-col justify-center text-left">
                  <span className="font-display text-base font-bold">{a}</span>
                  <span className="font-mono text-[13px] text-ink-200">{n == null ? 'not scored' : `now ${n.toFixed(1)}${t != null ? ` · ${gapWords(n, t)}` : ''}`}</span>
                </button>
                {t != null ? (
                  <Stepper value={t} min={MIN} max={MAX} step={STEP} decimals={1} label="" size="lg" name={`${a} goal`} onChange={(v) => setDraft((d) => ({ ...d, [a]: v }))} />
                ) : (
                  <Button kind="secondary" disabled={n == null} onClick={() => setDraft((d) => ({ ...d, [a]: firstTarget(n) }))}>
                    Add a goal
                  </Button>
                )}
              </div>
              {isOpen && (
                <div className="mt-2 flex flex-col gap-2 rounded-lg bg-surface-200 p-3 text-sm leading-5 text-ink-200">
                  {n != null && <p>Around level {Math.min(5, Math.max(1, Math.round(n)))}: {levels[a][Math.min(5, Math.max(1, Math.round(n))) - 1]}</p>}
                  {groups[a].length > 0 && (
                    <p className="font-mono text-[13px]">
                      {groups[a].map((g) => `${g.name} ${g.score == null ? '–' : g.score.toFixed(1)}`).join(' · ')}
                    </p>
                  )}
                  {t != null && (
                    <Button kind="text" className="self-start" onClick={() => setDraft((d) => ({ ...d, [a]: null }))}>
                      Remove the {a.toLowerCase()} goal
                    </Button>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </Drawer>
  );
}
