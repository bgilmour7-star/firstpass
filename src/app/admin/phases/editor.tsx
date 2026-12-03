'use client';

import { useState, useTransition } from 'react';
import type { AgeGroup } from '@/lib/drills/schema';
import { themeProblems, type ThemesDraft } from '@/lib/skills/themes';
import { discardThemes, publishThemes, saveThemes } from './actions';

export type TopicOption = { id: string; name: string; area: string; skills: string[] };

const input = 'w-full rounded-md border border-border-100 bg-surface-100 px-3 py-2 text-[15px] leading-6 placeholder:text-ink-200/70 focus-visible:border-rink-100';
const btn = 'min-h-11 rounded-full px-4 text-sm hover:bg-surface-200 disabled:opacity-[var(--opacity-disabled)]';

function Field({ label, hint, className = '', children }: { label: string; hint?: string; className?: string; children: React.ReactNode }) {
  return (
    <label className={`flex flex-col gap-1 ${className}`}>
      <span className="text-sm font-medium">
        {label}
        {hint && <span className="ml-2 font-normal text-ink-200">{hint}</span>}
      </span>
      {children}
    </label>
  );
}

// Ids are permanent and opaque (decision 0059): the letters and digits a person can't misread.
const ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';
const newId = (prefix: 'th' | 'ph') => `${prefix}_${Array.from({ length: 6 }, () => ALPHABET[Math.floor(Math.random() * ALPHABET.length)]).join('')}`;

const same = (a: ThemesDraft, b: ThemesDraft) => JSON.stringify([a.phases, a.themes]) === JSON.stringify([b.phases, b.themes]);

export function PhasesEditor({ age, initial, live, topics, usage, hasDraft }: { age: AgeGroup; initial: ThemesDraft; live: ThemesDraft | null; topics: TopicOption[]; usage: Record<string, number>; hasDraft: boolean }) {
  const [saved, setSaved] = useState(initial);
  const [doc, setDoc] = useState(initial);
  const [pending, start] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  const [problems, setProblems] = useState<string[]>([]);
  const [unpublished, setUnpublished] = useState(hasDraft);
  const dirty = !same(doc, saved);
  const areas = [...new Set(topics.map((t) => t.area))];
  const topicById = new Map(topics.map((t) => [t.id, t]));

  const setPhase = (id: string, name: string) => setDoc((d) => ({ ...d, phases: d.phases.map((p) => (p.id === id ? { ...p, name } : p)) }));
  const setTheme = (id: string, patch: Partial<ThemesDraft['themes'][number]>) => setDoc((d) => ({ ...d, themes: d.themes.map((t) => (t.id === id ? { ...t, ...patch } : t)) }));
  const addPhase = () => setDoc((d) => ({ ...d, phases: [...d.phases, { id: newId('ph'), name: '' }] }));
  const addTheme = (phase: string) => setDoc((d) => ({ ...d, themes: [...d.themes, { id: newId('th'), phase, topic: '', name: '', teaches: '' }] }));
  const removeTheme = (id: string) => setDoc((d) => ({ ...d, themes: d.themes.filter((t) => t.id !== id) }));
  const removePhase = (id: string) => setDoc((d) => ({ ...d, phases: d.phases.filter((p) => p.id !== id), themes: d.themes.filter((t) => t.phase !== id) }));
  function movePhase(id: string, by: -1 | 1) {
    setDoc((d) => {
      const i = d.phases.findIndex((p) => p.id === id);
      const j = i + by;
      if (i < 0 || j < 0 || j >= d.phases.length) return d;
      const phases = [...d.phases];
      [phases[i], phases[j]] = [phases[j], phases[i]];
      return { ...d, phases };
    });
  }
  function moveTheme(id: string, by: -1 | 1) {
    setDoc((d) => {
      const t = d.themes.find((x) => x.id === id);
      if (!t) return d;
      const mates = d.themes.filter((x) => x.phase === t.phase);
      const i = mates.findIndex((x) => x.id === id);
      const other = mates[i + by];
      if (!other) return d;
      const themes = [...d.themes];
      const a = themes.findIndex((x) => x.id === id);
      const b = themes.findIndex((x) => x.id === other.id);
      [themes[a], themes[b]] = [themes[b], themes[a]];
      return { ...d, themes };
    });
  }

  function run(fn: () => Promise<{ ok: true } | { ok: false; error: string; problems?: string[] }>, done: string, after?: () => void) {
    setMessage(null);
    setProblems([]);
    start(async () => {
      const r = await fn();
      if (r.ok) {
        setMessage(done);
        after?.();
      } else {
        setMessage(r.error);
        setProblems(r.problems ?? []);
      }
    });
  }
  const save = () => run(() => saveThemes(age, doc), 'Draft saved. Coaches still see the published set.', () => { setSaved(doc); setUnpublished(true); });
  const publish = () => run(() => publishThemes(age, doc), 'Published. Seasons now run on this set.', () => { setSaved(doc); setUnpublished(false); });
  const discard = () => run(() => discardThemes(age), 'Edits thrown away.', () => { const back = live ?? { ...doc, phases: [], themes: [] }; setDoc(back); setSaved(back); setUnpublished(false); });

  const issues = themeProblems(doc, new Set(topics.map((t) => t.id)));
  const changedFromLive = !live || !same(doc, live);

  return (
    <div className="flex flex-col gap-6 pb-24">
      {doc.phases.length === 0 && (
        <p className="rounded-md bg-surface-200 p-4 text-sm text-ink-200">No phases for {age} yet. Add a phase, then two or three themes in it. Nothing changes for coaches until you publish.</p>
      )}

      {doc.phases.map((p, pi) => {
        const mates = doc.themes.filter((t) => t.phase === p.id);
        const inUse = mates.some((t) => (usage[t.id] ?? 0) > 0);
        return (
          <section key={p.id} aria-label={p.name || 'New phase'} className="overflow-hidden rounded-lg border border-border-100">
            <div className="flex flex-wrap items-end gap-3 bg-surface-200 px-4 py-3">
              <Field label={`Phase ${pi + 1} name`} className="min-w-52 flex-1 sm:max-w-sm">
                <input placeholder="e.g. Find your feet" maxLength={40} className={`${input} font-medium`} value={p.name} onChange={(e) => setPhase(p.id, e.target.value)} />
              </Field>
              <span className="text-sm text-ink-200">{mates.length} theme{mates.length === 1 ? "" : "s"} (needs 2–3)</span>
              <span className="ml-auto flex">
                <button type="button" className={btn} onClick={() => movePhase(p.id, -1)} disabled={pi === 0} aria-label="Move phase up">↑</button>
                <button type="button" className={btn} onClick={() => movePhase(p.id, 1)} disabled={pi === doc.phases.length - 1} aria-label="Move phase down">↓</button>
                <button type="button" className={btn} onClick={() => removePhase(p.id)} disabled={inUse} title={inUse ? 'Teams are on a theme in this phase' : undefined}>Remove phase</button>
              </span>
            </div>

            <div className="flex flex-col divide-y divide-border-100">
              {mates.map((t, ti) => {
                const topic = topicById.get(t.topic);
                const n = usage[t.id] ?? 0;
                return (
                  <div key={t.id} className="flex flex-col gap-3 px-4 py-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-medium uppercase tracking-wide text-ink-200">Theme {ti + 1}</span>
                      {n > 0 && <span className="text-xs text-ink-200">· {n} team{n === 1 ? ' is' : 's are'} here now</span>}
                      <span className="ml-auto flex">
                        <button type="button" className={btn} onClick={() => moveTheme(t.id, -1)} disabled={ti === 0} aria-label="Move theme up">↑</button>
                        <button type="button" className={btn} onClick={() => moveTheme(t.id, 1)} disabled={ti === mates.length - 1} aria-label="Move theme down">↓</button>
                        <button type="button" className={btn} onClick={() => removeTheme(t.id)} disabled={n > 0} title={n > 0 ? 'Teams are on this theme' : undefined}>Remove theme</button>
                      </span>
                    </div>
                    <div className="grid gap-3 md:grid-cols-2">
                      <Field label="Theme name" hint="What coaches see">
                        <input placeholder="e.g. Stand tall" maxLength={40} className={input} value={t.name} onChange={(e) => setTheme(t.id, { name: e.target.value })} />
                      </Field>
                      <Field label="Works on" hint="A topic in the skill library">
                        <select className={input} value={t.topic} onChange={(e) => setTheme(t.id, { topic: e.target.value })}>
                          <option value="">Choose a topic…</option>
                          {areas.map((a) => (
                            <optgroup key={a} label={a}>
                              {topics.filter((x) => x.area === a).map((x) => (
                                <option key={x.id} value={x.id}>{x.name}</option>
                              ))}
                            </optgroup>
                          ))}
                        </select>
                        {topic && (
                          <span className="text-sm text-ink-200">
                            <span className="font-medium text-ink-100">{topic.area}</span> · skills: {topic.skills.length ? topic.skills.join(', ') : 'none yet'}
                          </span>
                        )}
                      </Field>
                    </div>
                    <Field label="What it teaches" hint="One plain line, shown under the theme name">
                      <textarea placeholder="e.g. Ready stance, knees bent, and staying up on two feet." rows={2} maxLength={300} className={input} value={t.teaches} onChange={(e) => setTheme(t.id, { teaches: e.target.value })} />
                    </Field>
                  </div>
                );
              })}
              {mates.length < 3 && (
                <div className="px-4 py-3">
                  <button type="button" onClick={() => addTheme(p.id)} className="min-h-11 rounded-full border border-border-200 px-4 text-sm hover:bg-surface-200">
                    Add a theme
                  </button>
                </div>
              )}
            </div>
          </section>
        );
      })}

      <button type="button" onClick={addPhase} className="min-h-11 self-start rounded-full border border-border-200 px-4 text-sm hover:bg-surface-200">
        Add a phase
      </button>

      {(message || problems.length > 0) && (
        <div role="status" className="rounded-md bg-surface-200 p-4 text-sm">
          {message}
          {problems.length > 0 && (
            <ul className="mt-2 list-disc pl-5">
              {problems.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      {(dirty || unpublished) && (
        <div className="fixed bottom-0 left-[var(--rail-w,0px)] right-0 z-30 border-t border-border-100 bg-surface-100 pb-[env(safe-area-inset-bottom,0px)]">
          <div className="flex flex-wrap items-center gap-3 px-4 py-3 lg:px-8">
            <span className="text-sm font-medium">{dirty ? 'Unsaved changes' : 'Draft saved, not published'}</span>
            {issues.length > 0 && <span className="text-xs text-ink-200">{issues.length} to fix before publishing</span>}
            <span className="ml-auto flex flex-wrap gap-2">
              {(dirty || unpublished) && (
                <button type="button" onClick={discard} disabled={pending} className={btn}>
                  Discard
                </button>
              )}
              {dirty && (
                <button type="button" onClick={save} disabled={pending} className="min-h-11 rounded-full border border-border-200 px-5 text-sm hover:bg-surface-200 disabled:opacity-[var(--opacity-disabled)]">
                  {pending ? 'Saving…' : 'Save draft'}
                </button>
              )}
              <button type="button" onClick={publish} disabled={pending || !changedFromLive} className="min-h-11 rounded-full bg-rink-100 px-6 text-sm font-medium text-surface-100 hover:bg-rink-200 disabled:opacity-[var(--opacity-disabled)]">
                {pending ? 'Working…' : 'Publish'}
              </button>
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
