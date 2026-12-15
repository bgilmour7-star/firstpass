import { levelPos, shade, sum } from '@/lib/progress/levelbar';

// One meaning for each mark, everywhere in Progress (decision 0076):
//   blue dot  = where the team average is now
//   black tick = where the season goal needs it to be by now (the pace)
//   flag      = the season goal itself
// Five equal slots for levels 1 to 5, shaded by how many skill groups (or skaters) sit at each level.

// Lighter than the pips in LevelBar: the dot and the tick draw over these, so the darkest step must still let them read.
const SLOT = ['border-border-100', 'border-transparent bg-rink-100/16', 'border-transparent bg-rink-100/32', 'border-transparent bg-rink-100/48', 'border-transparent bg-rink-100/64'];

export type Goal = { target: number; expected: number | null };

export function ProgressScale({ counts, score, goal, noun }: { counts: readonly number[]; score: number | null; goal?: Goal | null; noun: string }) {
  const total = sum(counts);
  const parts = [`${noun} at levels 1 to 5: ${counts.join(', ')}`, score != null ? `team average ${score.toFixed(1)}` : '', goal ? `season goal ${goal.target.toFixed(1)}` : '', goal?.expected != null ? `goal needs ${goal.expected.toFixed(1)} by now` : ''];
  return (
    <span className="relative block h-7" role="img" aria-label={parts.filter(Boolean).join('. ')}>
      <span className="absolute inset-0 grid grid-cols-5 gap-1">
        {counts.map((k, i) => (
          <span key={i} className={`rounded-md border ${SLOT[shade(k, total)]}`} />
        ))}
      </span>
      <span aria-hidden="true" className="pointer-events-none absolute inset-0">
        {goal?.expected != null && <span className="absolute inset-y-0 w-[3px] -translate-x-1/2 rounded-sm bg-ink-100" style={{ left: `${levelPos(goal.expected)}%` }} />}
        {score != null && <span className="absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full bg-rink-100 ring-2 ring-surface-100" style={{ left: `${levelPos(score)}%` }} />}
        {goal && <Flag className="absolute top-1/2 -translate-x-0.5 -translate-y-1/2" style={{ left: `${levelPos(goal.target)}%` }} />}
      </span>
    </span>
  );
}

/** The season-goal flag: white with a dark outline, so it reads on any tile. */
export function Flag({ className, style }: { className?: string; style?: React.CSSProperties }) {
  return (
    <svg aria-hidden="true" className={className} style={style} width="12" height="18" viewBox="0 0 12 18">
      <path d="M2 17V1l9 4-9 4" className="fill-surface-100 stroke-ink-100" strokeWidth="1.4" strokeLinejoin="round" />
    </svg>
  );
}

/** The row of marks under a scale: blue dot (average), black tick (what the goal needs now), flag (the goal). Any part can be left out. */
export function Marks({ score, goal }: { score?: number | null; goal?: Goal | null }) {
  return (
    <span aria-hidden="true" className="relative mt-1 block h-4">
      {goal?.expected != null && <span className="absolute top-0 h-3 w-0.5 -translate-x-1/2 bg-ink-100" style={{ left: `${levelPos(goal.expected)}%` }} />}
      {goal && (
        <Flag className="absolute top-0 -translate-x-0.5" style={{ left: `${levelPos(goal.target)}%` }} />
      )}
      {score != null && <span className="absolute top-0 size-3 -translate-x-1/2 rounded-full bg-rink-100 ring-2 ring-surface-100" style={{ left: `${levelPos(score)}%` }} />}
    </span>
  );
}

/** The 1 to 5 header over a list of scales, in the same columns as the rows. */
export function ScaleHeader() {
  return (
    <div aria-hidden="true" className="grid grid-cols-1 gap-x-4 pb-1.5 sm:grid-cols-[150px_minmax(0,1fr)_72px]">
      <span className="grid grid-cols-5 gap-1 text-center font-mono text-[11px] text-ink-200 sm:col-start-2">
        {[1, 2, 3, 4, 5].map((n) => (
          <span key={n}>{n}</span>
        ))}
      </span>
    </div>
  );
}

/** The one legend for the marks, above the list. `levels` adds the shaded slots (a list of scales); `goals` adds the goal marks. */
export function MarksLegend({ goals, levels = false }: { goals: boolean; levels?: boolean }) {
  return (
    <span className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-ink-200">
      {goals && (
        <span className="inline-flex items-center gap-1.5">
          <Flag /> Goal
        </span>
      )}
      <span className="inline-flex items-center gap-1.5">
        <span aria-hidden="true" className="size-3 rounded-full bg-rink-100" /> Team average now
      </span>
      {goals && (
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className="h-3.5 w-[3px] rounded-sm bg-ink-100" /> Where the goal needs it now
        </span>
      )}
      {levels && (
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className="h-2.5 w-3.5 rounded-[3px] bg-rink-100/32" /> Skill groups at each level
        </span>
      )}
    </span>
  );
}
