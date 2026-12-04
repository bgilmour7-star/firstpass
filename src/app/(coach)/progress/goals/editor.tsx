'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import type { Attribute } from '@/lib/progress/levels';
import { firstTarget, nextTarget, STEP } from '@/lib/progress/goal-target';
import { removeGoal, saveGoal } from '../actions';

// Season goals (decision 0065): the head coach picks a target score for an area, in 0.5 steps, and a date.
// The skill groups under the area show where the team is now, so the coach sees which ones hold it back.

type Existing = { id: string; attribute: Attribute; targetScore: number; byDate: string };
type Group = { name: string; score: number | null };

export function GoalEditor({
  attributes,
  levels,
  now,
  groups,
  existing,
  defaultDate,
  start,
}: {
  attributes: readonly Attribute[];
  levels: Record<Attribute, readonly string[]>;
  /** The latest report's team score per area, 1 to 5. Null when the area has no score yet. */
  now: Record<Attribute, number | null>;
  groups: Record<Attribute, Group[]>;
  existing: Existing[];
  /** The team's last practice in the calendar feed, or '' when there is none: the coach then picks their own date. */
  defaultDate: string;
  /** Open on this area. */
  start: Attribute | null;
}) {
  const router = useRouter();
  const first = start ?? existing[0]?.attribute ?? attributes[0];
  const ex = (a: Attribute) => existing.find((g) => g.attribute === a);
  const [attr, setAttr] = useState<Attribute>(first);
  const [target, setTarget] = useState<number | null>(() => ex(first)?.targetScore ?? firstTarget(now[first]));
  const [date, setDate] = useState(() => ex(first)?.byDate ?? defaultDate);
  const [error, setError] = useState<string | null>(null);
  const [pending, startT] = useTransition();

  const pick = (a: Attribute) => {
    setAttr(a);
    setTarget(ex(a)?.targetScore ?? firstTarget(now[a]));
    setDate(ex(a)?.byDate ?? defaultDate);
    setError(null);
  };
  const cur = now[attr];
  const min = nextTarget(cur, null, 1);
  const save = () =>
    startT(async () => {
      setError(null);
      if (target == null) return;
      const r = await saveGoal({ attribute: attr, targetScore: target, byDate: date });
      if (!r.ok) return setError(r.error);
      router.push('/progress#goals');
    });
  const remove = (id: string) =>
    startT(async () => {
      const r = await removeGoal(id);
      if (!r.ok) return setError(r.error);
      router.refresh();
    });
  const level = target == null ? null : Math.min(5, Math.max(1, Math.round(target)));

  return (
    <div className="flex flex-col gap-5">
      <div role="tablist" aria-label="Skill" className="flex flex-wrap gap-1.5">
        {attributes.map((a) => (
          <button
            key={a}
            type="button"
            role="tab"
            aria-selected={a === attr}
            onClick={() => pick(a)}
            className={`min-h-11 rounded-full px-4 text-sm ${a === attr ? 'bg-ink-100 text-surface-100' : 'border border-border-100 hover:bg-surface-300'}`}
          >
            {a}
            {ex(a) && <span className={`ml-1.5 text-xs ${a === attr ? 'text-surface-100' : 'text-rink-100'}`}>· goal</span>}
          </button>
        ))}
      </div>

      {cur == null ? (
        <p className="text-sm text-ink-200">{attr} hasn’t been scored yet. Once your report has a {attr.toLowerCase()} score you can set a goal for it.</p>
      ) : (
        <>
          <div className="flex items-start gap-6">
            <div>
              <p className="text-xs text-ink-200">Now</p>
              <p className="flex h-11 items-center font-mono text-[28px] leading-none text-ink-100">{cur.toFixed(1)}</p>
            </div>
            <div>
              <p className="text-xs text-ink-200">Goal</p>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => setTarget((t) => nextTarget(cur, t, -1))} disabled={target == null || target <= (min ?? 5)} aria-label={`Goal down ${STEP}`} className="grid size-11 place-items-center rounded-full border border-border-200 text-xl hover:bg-surface-300 disabled:opacity-40">
                  −
                </button>
                <b className="w-12 text-center font-mono text-[28px] font-medium leading-none text-rink-100" aria-live="polite">
                  {target == null ? '–' : target.toFixed(1)}
                </b>
                <button type="button" onClick={() => setTarget((t) => nextTarget(cur, t, 1))} disabled={target == null || target >= 5} aria-label={`Goal up ${STEP}`} className="grid size-11 place-items-center rounded-full border border-border-200 text-xl hover:bg-surface-300 disabled:opacity-40">
                  +
                </button>
              </div>
            </div>
          </div>
          {level != null && <p className="text-sm leading-5 text-ink-200">Around level {level}: {levels[attr][level - 1]}</p>}

          {groups[attr].length > 0 && (
            <section className="flex flex-col gap-1">
              <h2 className="font-display text-base font-bold">Skill groups in {attr.toLowerCase()}</h2>
              <ul className="flex flex-col">
                {groups[attr].map((g) => (
                  <li key={g.name} className="flex min-h-10 items-center gap-3 border-b border-border-100 text-sm last:border-b-0">
                    <span>{g.name}</span>
                    <span className="ml-auto font-mono text-ink-200">{g.score == null ? '–' : g.score.toFixed(1)}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">By</span>
            <input type="date" value={date} min={new Date().toISOString().slice(0, 10)} onChange={(e) => setDate(e.target.value)} className="min-h-11 w-fit rounded-[10px] border border-border-200 bg-surface-100 px-3" />
            {!defaultDate && !date && <span className="text-xs text-ink-200">Pick the last day of your season. We don’t assume one.</span>}
          </label>

          {error && (
            <p role="alert" className="text-sm text-warn-text">
              {error}
            </p>
          )}
          <button type="button" onClick={save} disabled={pending || target == null || !date} className="min-h-12 self-start rounded-full bg-rink-100 px-6 text-base font-semibold text-surface-100 hover:bg-rink-200 disabled:opacity-50">
            {pending ? 'Saving…' : ex(attr) ? `Change the ${attr.toLowerCase()} goal` : `Set the ${attr.toLowerCase()} goal`}
          </button>
        </>
      )}

      {existing.length > 0 && (
        <section className="flex flex-col gap-2 border-t border-border-100 pt-4">
          <h2 className="font-display text-base font-bold">Goals now ({existing.length} of {attributes.length})</h2>
          <ul className="flex flex-col">
            {existing.map((g) => (
              <li key={g.id} className="flex min-h-11 items-center gap-3 border-b border-border-100 py-1 text-sm last:border-b-0">
                <b className="font-semibold">{g.attribute}</b>
                <span className="font-mono text-xs text-ink-200">
                  {g.targetScore.toFixed(1)} by {new Date(`${g.byDate}T12:00:00`).toLocaleDateString('en-CA', { month: 'short', day: 'numeric' })}
                </span>
                <button type="button" onClick={() => remove(g.id)} disabled={pending} className="ml-auto min-h-11 px-2 text-sm text-ink-200 hover:text-ink-100">
                  Remove
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
