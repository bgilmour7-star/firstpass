'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { OVERALL, OVERALL_LABEL, type Checkin, type CheckinFocus } from '@/lib/plans/checkin';
import { saveCheckin } from '../../actions';

// The after-scrimmage check-in (canvas "Scrimmage check-in with focus"): a scrimmage has no drills to
// mark, so it asks how it went, optionally what to work on next (a skill group and one skill), and a note.

export type FocusTopic = { id: string; name: string; skills: { id: string; name: string }[] };

const FEEL_HINT = { rough: 'Hard day', ok: 'Normal day', great: 'Fun and sharp' } as const;
const FIRST = ['Stopping', 'Passing and receiving', 'Playing the game', 'Moving puck control', 'Shots', 'Backward skating', 'Stick checks', 'Edge control'];

const chip = (on: boolean) => `min-h-11 rounded-full border px-3.5 text-sm ${on ? 'border-ink-100 bg-ink-100 font-semibold text-surface-100' : 'border-border-100 bg-surface-100 hover:bg-surface-200'}`;

export function ScrimmageForm({ practiceId, day, header, initial, topics }: { practiceId: string; day: string; header: React.ReactNode; initial: Checkin | null; topics: FocusTopic[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState('');
  const [overall, setOverall] = useState<Checkin['overall']>(initial?.overall ?? 'ok');
  const [focus, setFocus] = useState<CheckinFocus | null>(initial?.focus ?? null);
  const [all, setAll] = useState(false);
  const [note, setNote] = useState(initial?.note ?? '');
  const shown = all ? topics : [...FIRST.map((n) => topics.find((t) => t.name === n)), ...(focus && !FIRST.includes(topics.find((t) => t.id === focus.topic)?.name ?? '') ? [topics.find((t) => t.id === focus.topic)] : [])].filter((t): t is FocusTopic => !!t);
  const topic = topics.find((t) => t.id === focus?.topic);
  const picked = focus?.skill ? topic?.skills.find((s) => s.id === focus.skill)?.name : topic?.name;

  function save() {
    setError('');
    start(async () => {
      const r = await saveCheckin(practiceId, { overall, note, focus });
      if (r.ok) router.push(`/plans/${practiceId}/check-in?saved=1${r.planned ? `&planned=${r.planned}${r.guessed ? '&guessed=1' : ''}` : ''}`);
      else setError(r.error);
    });
  }

  return (
    <div className="mx-auto flex max-w-md flex-col pb-32">
      <div className="flex flex-col gap-1 pb-4">
        {header}
        <h1 className="font-display text-[26px] font-extrabold leading-8">How was {day}’s scrimmage?</h1>
      </div>

      <section className="border-t border-border-100 py-4">
        <h2 className="sr-only">How did it go overall?</h2>
        <div role="group" aria-label="How did it go overall" className="grid grid-cols-3 gap-2">
          {OVERALL.map((o) => (
            <button
              key={o}
              type="button"
              aria-pressed={overall === o}
              onClick={() => setOverall(overall === o ? null : o)}
              className={`flex min-h-16 flex-col items-center justify-center gap-0.5 rounded-xl border-[1.5px] text-[15px] ${overall === o ? 'border-ink-100 bg-ink-100 text-surface-100' : 'border-border-100 bg-surface-100 hover:bg-surface-200'}`}
            >
              <span className="font-semibold">{OVERALL_LABEL[o][0]}</span>
              <span className={`text-[11px] ${overall === o ? 'text-surface-300' : 'text-ink-200'}`}>{FEEL_HINT[o]}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="border-t border-border-100 py-4">
        <h2 className="mb-2.5 font-display text-lg font-bold">
          Anything to work on next? <span className="ml-1 font-body text-[13px] font-normal text-ink-200">Optional.</span>
        </h2>
        <div role="group" aria-label="Skill group to work on" className="flex flex-wrap gap-1.5">
          {shown.map((t) => (
            <button key={t.id} type="button" aria-pressed={focus?.topic === t.id} onClick={() => setFocus(focus?.topic === t.id ? null : { topic: t.id, skill: null })} className={chip(focus?.topic === t.id)}>
              {t.name}
            </button>
          ))}
          <button type="button" onClick={() => setAll(!all)} className="min-h-11 px-3 text-sm font-medium text-rink-100">
            {all ? 'Fewer groups' : `All ${topics.length} groups`}
          </button>
        </div>
        {topic && (
          <fieldset className="mt-3.5 rounded-md bg-surface-200 px-3.5 py-2.5">
            <legend className="sr-only">One skill in {topic.name}</legend>
            <p className="mb-0.5 text-[13px] text-ink-200">One skill in {topic.name}, if you saw something specific</p>
            {topic.skills.map((s) => {
              const on = focus?.skill === s.id;
              return (
                <button key={s.id} type="button" aria-pressed={on} onClick={() => setFocus({ topic: topic.id, skill: on ? null : s.id })} className="flex min-h-11 w-full items-center gap-3 text-left text-sm">
                  <span className={`grid h-5 w-5 flex-none place-items-center rounded-full border-[1.5px] ${on ? 'border-ink-100' : 'border-ink-200'}`}>
                    <span className={`h-2.5 w-2.5 rounded-full ${on ? 'bg-ink-100' : ''}`} />
                  </span>
                  {s.name}
                </button>
              );
            })}
          </fieldset>
        )}
      </section>

      <section className="border-t border-border-100 py-4">
        <label htmlFor="scrimmage-note" className="mb-2 block font-display text-base font-bold">
          A note <span className="font-body text-[13px] font-normal text-ink-200">Optional. No kids’ names, please.</span>
        </label>
        <textarea id="scrimmage-note" rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Lots of loose pucks near the net" className="w-full resize-none rounded-md border border-border-100 bg-surface-100 px-3 py-2 text-[15px]" />
      </section>

      <div className="fixed bottom-0 left-[var(--rail-w,0px)] right-0 z-30 border-t border-border-100 bg-surface-100 pb-[env(safe-area-inset-bottom,0px)]">
        <div className="mx-auto flex max-w-md flex-col gap-1 px-4 py-3">
          {error && (
            <p role="alert" className="text-sm text-flag-100">
              {error}
            </p>
          )}
          <button type="button" onClick={save} disabled={pending} className="min-h-12 rounded-full bg-rink-100 text-base font-semibold text-surface-100 hover:bg-rink-200 disabled:opacity-[var(--opacity-disabled)]">
            {pending ? 'Saving…' : initial ? 'Save changes' : 'Done'}
          </button>
          <p className="text-center text-xs text-ink-200">{picked ? `Next focus: ${picked}` : 'No focus. That is fine.'}</p>
        </div>
      </div>
    </div>
  );
}
