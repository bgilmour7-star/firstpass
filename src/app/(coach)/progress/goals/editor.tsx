'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import type { Attribute } from '@/lib/progress/levels';
import type { Status } from '@/lib/progress/pace';
import { firstTarget, gapWords, nextTarget, STEP } from '@/lib/progress/goal-target';
import { Lane } from '@/components/progress-lanes';
import { saveGoals } from '../actions';

// Season goals (decisions 0065, 0071): every skill on one list. The coach steps any goal, picks the one end date
// and saves once. Saved goals show where they stand, so the same list is the overview. Other coaches see it read-only.

type Existing = { id: string; attribute: Attribute; targetScore: number; byDate: string; status: Status | null; expected: number | null };
type Group = { name: string; score: number | null };

const STATUS = { ahead: 'Ahead', behind: 'Behind', 'on-pace': 'On pace', reached: 'Goal reached', short: 'Short of goal' } as const;
const tone = (s: Status | null) => (s === 'behind' || s === 'short' ? 'text-warn-text' : s === 'ahead' || s === 'reached' ? 'text-good-text' : 'text-ink-200');
const byWhen = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString('en-CA', { month: 'short', day: 'numeric' });
// Phone: name and score, the lane, then the status beside the stepper. Wide: name, lane over status, score, stepper.
const COLS = 'grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 sm:grid-cols-[150px_minmax(0,1fr)_48px_180px]';
const round = 'grid size-11 place-items-center rounded-full border border-border-200 text-xl hover:bg-surface-300 disabled:opacity-40';

export function GoalEditor({
  attributes,
  levels,
  now,
  groups,
  history,
  existing,
  defaultDate,
  start,
  readOnly,
}: {
  attributes: readonly Attribute[];
  levels: Record<Attribute, readonly string[]>;
  /** The latest report's team score per area, 1 to 5. Null when the area has no score yet. */
  now: Record<Attribute, number | null>;
  groups: Record<Attribute, Group[]>;
  /** Each area's score in the months before the latest, oldest first. */
  history: Record<Attribute, { label: string; score: number }[]>;
  existing: Existing[];
  /** The season's end, or '' when there is none: the coach then picks their own date. */
  defaultDate: string;
  /** Open this area's detail. */
  start: Attribute | null;
  readOnly: boolean;
}) {
  const router = useRouter();
  const saved = (a: Attribute) => existing.find((g) => g.attribute === a);
  const [targets, setTargets] = useState<Record<string, number | null>>(() => Object.fromEntries(attributes.map((a) => [a, saved(a)?.targetScore ?? null])));
  const savedDate = existing[0]?.byDate ?? defaultDate;
  const [date, setDate] = useState(savedDate);
  const [open, setOpen] = useState<Attribute | null>(start);
  const [error, setError] = useState<string | null>(null);
  const [pending, startT] = useTransition();

  const changed = (a: Attribute) => (targets[a] ?? null) !== (saved(a)?.targetScore ?? null);
  const dateChanged = date !== savedDate;
  const dirty = attributes.filter((a) => changed(a) || (dateChanged && targets[a] != null));
  const count = attributes.filter((a) => targets[a] != null).length;
  const set = (a: Attribute, t: number | null) => setTargets((p) => ({ ...p, [a]: t }));
  const addAll = () => setTargets((p) => Object.fromEntries(attributes.map((a) => [a, p[a] ?? firstTarget(now[a])])));
  const undo = () => {
    setTargets(Object.fromEntries(attributes.map((a) => [a, saved(a)?.targetScore ?? null])));
    setDate(savedDate);
    setError(null);
  };
  const save = () =>
    startT(async () => {
      setError(null);
      const r = await saveGoals({
        goals: attributes.filter((a) => targets[a] != null).map((a) => ({ attribute: a, targetScore: targets[a] })),
        byDate: date,
        remove: attributes.filter((a) => targets[a] == null && saved(a)),
      });
      if (!r.ok) return setError(r.error);
      router.push('/progress#goals');
    });

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <p className="text-[15px]">
          <b className="font-semibold">{count === 0 ? 'No goals yet' : `${count} of ${attributes.length} skills have a goal`}</b>
        </p>
        {!readOnly && (
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">Season ends</span>
            <input type="date" value={date} min={new Date().toISOString().slice(0, 10)} onChange={(e) => setDate(e.target.value)} className="min-h-11 w-fit rounded-[10px] border border-border-200 bg-surface-100 px-3" />
          </label>
        )}
      </div>
      {!readOnly && !defaultDate && !date && <p className="-mt-3 text-xs text-ink-200">Pick the last day of your season. We don’t assume one.</p>}

      <div>
        {/* The scale, in the same columns as the lanes below. */}
        <div className={`${COLS} pb-2`} aria-hidden="true">
          <span className="text-[13px] text-ink-200 max-sm:hidden">Level 1 to 5</span>
          <span className="col-span-2 grid grid-cols-5 gap-1 text-center font-mono text-[11px] text-ink-200 sm:col-span-1 sm:col-start-2">
            {[1, 2, 3, 4, 5].map((n) => (
              <span key={n}>{n}</span>
            ))}
          </span>
        </div>
        <ul className="flex flex-col">
          {attributes.map((a) => {
            const cur = now[a];
            const s = saved(a);
            const t = targets[a];
            const clean = !changed(a) && !(dateChanged && t != null);
            const isOpen = open === a;
            const shade = clean && (s?.status === 'behind' || s?.status === 'short');
            const lvl = t == null ? null : Math.min(5, Math.max(1, Math.round(t)));
            return (
              <li key={a} className={`border-t border-border-100 py-3.5 ${shade ? '-mx-3 rounded-lg bg-surface-200 px-3' : ''}`}>
                <div className={`${COLS} gap-y-2 sm:items-center`}>
                  <button type="button" onClick={() => setOpen(isOpen ? null : a)} aria-expanded={isOpen} className="min-h-11 text-left font-display text-base font-bold sm:row-span-2">
                    {a}
                    {t != null && <span className="ml-1.5 rounded border border-border-100 px-1.5 py-px font-body text-[11px] font-normal text-ink-200">Goal</span>}
                  </button>
                  <b className="justify-self-end font-mono text-2xl font-medium sm:col-start-3 sm:row-span-2 sm:row-start-1 sm:justify-self-center">{cur == null ? '–' : cur.toFixed(1)}</b>
                  <span className="col-span-2 sm:col-span-1 sm:col-start-2 sm:row-start-1">
                    {cur == null ? <span className="text-sm text-ink-200">Not scored yet. Score a month first.</span> : <Lane row={{ attribute: a, now: cur, before: null, history: history[a].map((h) => h.score), goal: t == null ? null : { target: t, expected: clean ? (s?.expected ?? null) : null, status: clean ? (s?.status ?? null) : null, byDate: date || s?.byDate || '' } }} />}
                  </span>
                  {cur != null && (
                    <span className={`min-w-0 text-[13px] sm:col-start-2 sm:row-start-2 ${t == null ? 'text-ink-200' : clean ? tone(s?.status ?? null) : 'text-ink-100'}`}>
                      {t == null ? 'No goal' : clean && s?.status ? `${s.status === 'reached' && cur > t + 0.05 ? 'Above the goal' : STATUS[s.status]} · goal ${t.toFixed(1)} by ${byWhen(s.byDate)}` : `Goal ${t.toFixed(1)} · ${gapWords(cur, t)}${clean ? '' : ' · not saved'}`}
                    </span>
                  )}
                  {!readOnly && cur != null && (
                    <span className="flex items-center justify-end gap-1.5 sm:col-start-4 sm:row-span-2 sm:row-start-1 sm:justify-start sm:gap-2">
                      {t == null ? (
                        <button type="button" onClick={() => { set(a, firstTarget(cur)); setOpen(a); }} className="min-h-11 rounded-full border border-border-200 px-5 text-sm font-medium hover:bg-surface-300">
                          Add a goal
                        </button>
                      ) : (
                        <>
                          <button type="button" onClick={() => set(a, nextTarget(cur, t, -1))} disabled={t <= 1} aria-label={`${a} goal down ${STEP}`} className={round}>
                            −
                          </button>
                          <b className="w-10 text-center font-mono text-[22px] font-medium text-rink-100" aria-live="polite">
                            {t.toFixed(1)}
                          </b>
                          <button type="button" onClick={() => set(a, nextTarget(cur, t, 1))} disabled={t >= 5} aria-label={`${a} goal up ${STEP}`} className={round}>
                            +
                          </button>
                          <button type="button" onClick={() => set(a, null)} className="ml-1 hidden min-h-11 px-2 text-sm text-ink-200 hover:text-ink-100 sm:block">
                            Remove
                          </button>
                        </>
                      )}
                    </span>
                  )}
                </div>
                {isOpen && cur != null && (
                  <div className="mt-3 flex flex-col gap-3 rounded-[10px] bg-surface-200 p-4 sm:ml-[150px]">
                    {history[a].length > 0 && (
                      <p className="font-mono text-[13px] text-ink-200">
                        {[...history[a], { label: 'Now', score: cur }].map((h) => `${h.label} ${h.score.toFixed(1)}`).join(' → ')}
                      </p>
                    )}
                    {lvl != null && <p className="text-sm leading-5 text-ink-200">Around level {lvl}: {levels[a][lvl - 1]}</p>}
                    {groups[a].length > 0 && (
                      <div>
                        <h3 className="text-sm font-semibold">Skill groups in {a.toLowerCase()}</h3>
                        <ul className="mt-1 flex flex-col">
                          {groups[a].map((g) => (
                            <li key={g.name} className="flex min-h-9 items-center gap-3 border-b border-border-100 text-sm last:border-b-0">
                              <span>{g.name}</span>
                              <span className="ml-auto font-mono text-ink-200">{g.score == null ? '–' : g.score.toFixed(1)}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {!readOnly && t != null && (
                      <button type="button" onClick={() => set(a, null)} className="min-h-11 self-start text-sm text-ink-200 underline sm:hidden">
                        Remove the {a.toLowerCase()} goal
                      </button>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </div>
      <p aria-hidden="true" className="-mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-ink-200">
        <span className="inline-flex items-center gap-1.5">
          <svg width="12" height="16" viewBox="0 0 12 16">
            <path d="M2 15 V1 l9 4 -9 4" fill="var(--surface-100)" stroke="var(--ink-100)" strokeWidth="1.4" strokeLinejoin="round" />
          </svg>
          Season goal
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3.5 w-0.5 bg-ink-100" />
          Where the goal needs it now
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-full border-2 border-rink-100 bg-surface-100" />
          Earlier months
        </span>
        <span>Tap a skill for its months and skill groups.</span>
      </p>

      {error && (
        <p role="alert" className="text-sm text-warn-text">
          {error}
        </p>
      )}

      {!readOnly && (
        <div className="sticky bottom-0 -mx-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-border-100 bg-surface-100 px-4 py-3 sm:mx-0 sm:px-0">
          <span className={`min-w-0 flex-[1_1_200px] text-sm text-ink-200 ${dirty.length === 0 ? 'max-sm:hidden' : ''}`}>
            {dirty.length === 0 ? (count === 0 ? 'Add a goal to the skills you want to grow.' : 'Nothing to save.') : `${dirty.length} to save: ${dirty.map((a) => a.toLowerCase()).join(', ')}`}
          </span>
          {count === 0 && (
            <button type="button" onClick={addAll} className="min-h-11 rounded-full border border-border-200 px-5 text-sm font-medium hover:bg-surface-300">
              Add a goal to every skill
            </button>
          )}
          {dirty.length > 0 && (
            <button type="button" onClick={undo} disabled={pending} className="min-h-11 px-2 text-sm text-ink-200 hover:text-ink-100">
              Undo
            </button>
          )}
          <button type="button" onClick={save} disabled={pending || dirty.length === 0 || !date} className="min-h-12 rounded-full bg-rink-100 px-6 text-base font-semibold text-surface-100 hover:bg-rink-200 disabled:opacity-50">
            {pending ? 'Saving…' : 'Save goals'}
          </button>
        </div>
      )}
    </div>
  );
}
