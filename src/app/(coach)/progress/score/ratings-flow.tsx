'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { saveRatings } from '../actions';

// Monthly skill group ratings (decision 0063): one group per step, one tap on a level from 1 to 5, saved as you go.
// Last month's own rating and the all-coach average are shown for context; this month's other coaches never are.

export type RatingGroup = {
  id: string;
  name: string;
  area: string;
  lines: readonly string[];
  examples: string[][];
};

type Props = {
  roundId: string;
  month: string;
  previousMonth: string | null;
  groups: RatingGroup[];
  initial: Record<string, number>;
  mine: Record<string, number>;
  avg: Record<string, number>;
  seconds: number;
};

export function RatingFlow(p: Props) {
  const router = useRouter();
  const [ratings, setRatings] = useState<Record<string, number>>(p.initial);
  const [step, setStep] = useState(() => {
    const i = p.groups.findIndex((g) => !p.initial[g.id]);
    return i < 0 ? 0 : i;
  });
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const since = useRef(Date.now());
  const secs = useRef(p.seconds);
  useEffect(() => {
    since.current = Date.now();
  }, [step]);

  const g = p.groups[step];
  const cur = ratings[g.id] ?? null;
  const prev = p.mine[g.id] ?? null;
  const avg = p.avg[g.id] ?? null;
  const last = step === p.groups.length - 1;
  const next = p.groups[step + 1];
  const changed = prev !== null && cur !== null && cur !== prev;
  const month = p.previousMonth ?? 'last month';

  const go = () => {
    if (cur === null) return;
    const nowSecs = secs.current + Math.round((Date.now() - since.current) / 1000);
    secs.current = nowSecs;
    const finish = p.groups.every((x) => ratings[x.id]);
    setError(null);
    start(async () => {
      const r = await saveRatings({
        roundId: p.roundId,
        ratings,
        seconds: nowSecs,
        finish: finish && last,
      });
      if (!r.ok) {
        setError(r.error);
        return;
      }
      if (last) router.push('/progress?scored=1');
      else setStep(step + 1);
    });
  };

  return (
    <div className="mx-auto flex max-w-md flex-col">
      <div className="flex min-h-11 items-center gap-2 text-[13px] text-ink-200">
        {step === 0 ? (
          <Link href="/progress" aria-label="Back to progress" className="-ml-3 grid h-11 w-11 place-items-center rounded-full hover:bg-surface-300">
            <Chevron />
          </Link>
        ) : (
          <button
            type="button"
            onClick={() => setStep(step - 1)}
            aria-label={`Back to ${p.groups[step - 1].name}`}
            className="-ml-3 grid h-11 w-11 place-items-center rounded-full hover:bg-surface-300"
          >
            <Chevron />
          </button>
        )}
        <span>
          {p.month} progress scoring · {step + 1} of {p.groups.length}
        </span>
        {next && <span className="ml-auto">Next: {next.name}</span>}
      </div>

      <h1 className="mt-2 font-display text-[28px] font-bold leading-tight">{g.name}</h1>
      <div className="mt-0.5 text-[13px] text-ink-200">{g.area}</div>
      <p className="mt-2 text-[15px]">Where is the team on {g.name}?</p>
      <p className="mt-1 text-[13px] text-ink-200">Pick the level most of your skaters are at.</p>

      <dl className="mt-3 grid grid-cols-2 gap-3 border-y border-border-100 py-2.5">
        <div>
          <dt className="text-xs text-ink-200">Your {month}</dt>
          <dd className="font-mono text-xl font-medium">{prev ?? '–'}</dd>
        </div>
        <div>
          <dt className="text-xs text-ink-200">All coaches, {month}</dt>
          <dd className="font-mono text-xl font-medium">{avg !== null ? avg.toFixed(1) : '–'}</dd>
        </div>
      </dl>

      <div role="radiogroup" aria-label={`${g.name} level`} className="mt-4 flex flex-col gap-2">
        {[5, 4, 3, 2, 1].map((lv) => {
          const on = cur === lv;
          const ex = g.examples[lv - 1];
          return (
            <button
              key={lv}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => setRatings((r) => ({ ...r, [g.id]: lv }))}
              className={`grid min-h-14 w-full grid-cols-[28px_minmax(0,1fr)_auto] items-center gap-3 rounded-xl border-[1.5px] px-3.5 py-2.5 text-left ${on ? 'border-ink-100 bg-ink-100 text-surface-100' : 'border-border-100 bg-surface-100 text-ink-100 hover:bg-surface-200'}`}
            >
              <span className="font-display text-xl font-bold">{lv}</span>
              <span className="flex flex-col gap-0.5">
                <span className="text-sm leading-5">{g.lines[lv - 1]}</span>
                {ex.length > 0 && <span className={`text-xs leading-4 ${on ? 'text-surface-300' : 'text-ink-200'}`}>e.g. {ex.join(', ')}</span>}
              </span>
              {prev === lv && <span className={`font-mono text-[11px] ${on ? 'text-surface-300' : 'text-ink-200'}`}>{p.previousMonth?.slice(0, 3) ?? 'Last'}</span>}
            </button>
          );
        })}
      </div>

      <div className="mt-3 flex min-h-11 items-center" aria-live="polite">
        <span className={`text-sm font-medium ${cur === null || !changed ? 'text-ink-200' : cur > prev! ? 'text-good-text' : 'text-warn-text'}`}>
          {cur === null ? 'Pick a level to go on' : prev === null ? `Rated ${cur}` : !changed ? `Same as ${month}` : cur > prev ? `Up from ${prev}` : `Down from ${prev}`}
        </span>
      </div>

      {error && (
        <p role="alert" className="mt-1 text-sm text-warn-text">
          {error}
        </p>
      )}
      <button
        type="button"
        onClick={go}
        disabled={pending || cur === null}
        className="mt-3 min-h-12 rounded-full bg-rink-100 px-5 text-base font-semibold text-surface-100 hover:bg-rink-200 disabled:opacity-50"
      >
        {pending ? 'Saving…' : last ? 'Finish' : cur !== null && prev !== null && !changed ? `Same · next: ${next.name}` : `Next: ${next.name}`}
      </button>
      <p className="mt-2 text-center text-xs text-ink-200">One rating per skill group · {p.groups.length} in all · saved after each</p>
    </div>
  );
}

function Chevron() {
  return (
    <svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 4l-6 6 6 6" />
    </svg>
  );
}
