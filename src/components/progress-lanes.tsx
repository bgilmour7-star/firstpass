// Progress on Home, drawn like "Over the season" (decision 0030): the five level slots, last round's hollow dot
// to this round's filled one, the score and the change. A goal skill adds the season goal (flag), where the goal
// needs it now (tick) and Ahead / Behind in words (decision 0031). Tokens only.

import type { ProgressRow } from '@/lib/home/progress-view';
import { levelPos } from '@/lib/progress/levelbar';
import { LevelLegend } from '@/components/level-bar';

const STATUS = { ahead: 'Ahead', behind: 'Behind', 'on-pace': 'On pace', reached: 'Goal reached', short: 'Short of goal' } as const;
const tone = (s: string | null) => (s === 'behind' || s === 'short' ? 'text-warn-text' : s === 'ahead' || s === 'reached' ? 'text-good-text' : 'text-ink-200');
const byWhen = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString('en-CA', { month: 'short', day: 'numeric' });

export function ProgressLanes({ rows, label, span }: { rows: ProgressRow[]; label: string; span: string }) {
  const goals = rows.some((r) => r.goal);
  return (
    <figure className="m-0" aria-label={label}>
      <LevelLegend>{span}</LevelLegend>
      <ul className="flex flex-col">
        {rows.map((r) => {
          const g = r.goal;
          const moved = r.now != null && r.before != null && r.now !== r.before;
          const delta = moved ? Math.round((r.now! - r.before!) * 10) / 10 : 0;
          // Only goals that are behind (or ended short) are shaded, so six goals don't shade every row.
          const shade = g?.status === 'behind' || g?.status === 'short';
          return (
            <li key={r.attribute} className={`grid grid-cols-[minmax(0,1fr)_72px] gap-x-4 gap-y-2 border-t border-border-100 py-3.5 sm:grid-cols-[160px_minmax(0,1fr)_88px] sm:items-center ${shade ? 'rounded-lg bg-surface-200 px-3 sm:-mx-3' : ''}`}>
              <span className="font-display text-base font-bold">
                {r.attribute}
                {g && <span className="ml-1.5 rounded border border-border-100 px-1.5 py-px font-body text-[11px] font-normal text-ink-200">Goal</span>}
              </span>
              <span className="order-3 col-span-2 flex flex-col gap-1.5 sm:order-none sm:col-span-1">
                {r.now != null ? <Lane row={r} /> : <span className="text-sm text-ink-200">Not scored</span>}
                {g && r.now != null && (
                  <span className={`text-[13px] ${tone(g.status)}`}>
                    {g.status ? STATUS[g.status] : 'Not scored yet'} · goal {g.target.toFixed(1)} by {byWhen(g.byDate)}
                  </span>
                )}
              </span>
              <span className="flex flex-wrap items-baseline justify-end gap-x-2">
                <b className="font-mono text-2xl font-medium">{r.now != null ? r.now.toFixed(1) : '–'}</b>
                {moved && <span className={`font-mono text-xs ${delta > 0 ? 'text-good-text' : 'text-warn-text'}`}>{delta > 0 ? `+${delta.toFixed(1)}` : delta.toFixed(1)}</span>}
              </span>
            </li>
          );
        })}
      </ul>
      {goals && (
        <p aria-hidden="true" className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-ink-200">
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
        </p>
      )}
    </figure>
  );
}

export function Lane({ row: r }: { row: ProgressRow }) {
  const g = r.goal;
  // The run of earlier months when there is one, else just last round's dot when it moved.
  const trail = r.history?.length ? r.history : r.before != null && r.before !== r.now ? [r.before] : [];
  return (
    <span className="relative block h-7">
      <span aria-hidden="true" className="absolute inset-0 grid grid-cols-5 gap-1">
        {[0, 1, 2, 3, 4].map((i) => (
          <span key={i} className="rounded-md border border-border-100" />
        ))}
      </span>
      {g && (
        <>
          <span aria-hidden="true" className="absolute top-1/2 border-t-[1.5px] border-dashed border-ink-200" style={{ left: `${Math.min(levelPos(r.now!), levelPos(g.target))}%`, width: `${Math.abs(levelPos(g.target) - levelPos(r.now!))}%` }} />
          {g.expected != null && <span aria-hidden="true" className="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-ink-100" style={{ left: `${levelPos(g.expected)}%` }} />}
          <svg aria-hidden="true" className="absolute -top-1 -translate-x-[2px]" style={{ left: `${levelPos(g.target)}%` }} width="12" height="18" viewBox="0 0 12 18">
            <path d="M2 17 V1 l9 4 -9 4" fill="var(--surface-100)" stroke="var(--ink-100)" strokeWidth="1.4" strokeLinejoin="round" />
          </svg>
        </>
      )}
      {trail.length > 0 && (
        <svg aria-hidden="true" className="absolute inset-0 size-full" viewBox="0 0 100 10" preserveAspectRatio="none">
          <polyline points={[...trail, r.now!].map((v) => `${levelPos(v)},5`).join(' ')} fill="none" stroke="var(--rink-100)" strokeWidth="3" strokeLinecap="round" vectorEffect="non-scaling-stroke" opacity="0.5" />
        </svg>
      )}
      {trail.map((v, i) => (
        <span key={i} aria-hidden="true" className="absolute top-1/2 size-[9px] -translate-x-1/2 -translate-y-1/2 rounded-full border-[1.5px] border-rink-100 bg-surface-100" style={{ left: `${levelPos(v)}%` }} />
      ))}
      <span aria-hidden="true" className="absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full bg-rink-100 ring-2 ring-surface-100" style={{ left: `${levelPos(r.now!)}%` }} />
    </span>
  );
}
