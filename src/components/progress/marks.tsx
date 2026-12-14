import { SLOT } from '@/components/level-bar';
import { levelPos, shade, sum } from '@/lib/progress/levelbar';

// One meaning for each mark, everywhere in Progress (decision 0076):
//   blue dot  = where the team average is now
//   black tick = where the season goal needs it to be by now (the pace)
//   flag      = the season goal itself
// Five equal slots for levels 1 to 5, shaded by how many skill groups (or skaters) sit at each level.

export type Goal = { target: number; expected: number | null };

export function ProgressScale({ counts, score, goal, noun }: { counts: readonly number[]; score: number | null; goal?: Goal | null; noun: string }) {
  const total = sum(counts);
  const parts = [`${noun} at levels 1 to 5: ${counts.join(', ')}`, score != null ? `team average ${score.toFixed(1)}` : '', goal ? `season goal ${goal.target.toFixed(1)}` : '', goal?.expected != null ? `goal needs ${goal.expected.toFixed(1)} by now` : ''];
  return (
    <span className="block" role="img" aria-label={parts.filter(Boolean).join('. ')}>
      <span className="grid h-7 grid-cols-5 gap-1">
        {counts.map((k, i) => (
          <span key={i} className={`grid place-items-center rounded-md border font-mono text-[11px] ${SLOT[shade(k, total)]}`}>
            {k > 0 ? k : ''}
          </span>
        ))}
      </span>
      <Marks score={score} goal={goal} />
    </span>
  );
}

/** The row of marks under a scale: blue dot (average), black tick (what the goal needs now), flag (the goal). Any part can be left out. */
export function Marks({ score, goal }: { score?: number | null; goal?: Goal | null }) {
  return (
    <span aria-hidden="true" className="relative mt-1 block h-4">
      {goal?.expected != null && <span className="absolute top-0 h-3 w-0.5 -translate-x-1/2 bg-ink-100" style={{ left: `${levelPos(goal.expected)}%` }} />}
      {goal && (
        <svg className="absolute top-0 h-4 w-3.5 -translate-x-[1px] text-ink-100" style={{ left: `${levelPos(goal.target)}%` }} viewBox="0 0 14 16" fill="currentColor">
          <path d="M1 0h1.5v16H1z" />
          <path d="M2.5 1h10l-3 3.5 3 3.5h-10z" />
        </svg>
      )}
      {score != null && <span className="absolute top-0 size-3 -translate-x-1/2 rounded-full bg-rink-100 ring-2 ring-surface-100" style={{ left: `${levelPos(score)}%` }} />}
    </span>
  );
}

/** The one legend for the marks. Shown once above a list of rows that can carry goals. */
export function MarksLegend({ goals }: { goals: boolean }) {
  return (
    <span className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-ink-200">
      <span className="inline-flex items-center gap-1.5">
        <span aria-hidden="true" className="size-3 rounded-full bg-rink-100" /> Team average now
      </span>
      {goals && (
        <>
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className="h-3 w-0.5 bg-ink-100" /> Where the goal needs it now
          </span>
          <span className="inline-flex items-center gap-1.5">
            <svg aria-hidden="true" className="h-4 w-3.5 text-ink-100" viewBox="0 0 14 16" fill="currentColor">
              <path d="M1 0h1.5v16H1z" />
              <path d="M2.5 1h10l-3 3.5 3 3.5h-10z" />
            </svg>{' '}
            Season goal
          </span>
        </>
      )}
    </span>
  );
}
