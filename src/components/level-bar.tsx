import { levelPos, shade, sum } from '@/lib/progress/levelbar';
import { Flag } from '@/components/progress/marks';

// Progress charts share one language (decision 0030): five equal slots for levels 1 to 5, always in the same place,
// so a bar from one month can sit beside a bar from another. Skaters at each level, or skill groups at each level
// when a month was scored by group. A small tick under the bar marks the average.

export const SLOT = [
  'border-border-100',
  'border-transparent bg-rink-100/12',
  'border-transparent bg-rink-100/25',
  'border-transparent bg-rink-100/45',
  'border-transparent bg-rink-100 text-surface-100',
];

export function LevelBar({ counts, score, noun }: { counts: readonly number[]; score: number | null; noun: string }) {
  const total = sum(counts);
  return (
    <span className="block" role="img" aria-label={`${noun} at levels 1 to 5: ${counts.join(', ')}${score != null ? `. Average ${score.toFixed(1)}` : ''}`}>
      <span className="grid h-7 grid-cols-5 gap-1">
        {counts.map((k, i) => (
          <span key={i} className={`grid place-items-center rounded-md border font-mono text-[11px] ${SLOT[shade(k, total)]}`}>
            {k > 0 ? k : ''}
          </span>
        ))}
      </span>
      {score != null && (
        <span aria-hidden="true" className="relative mt-0.5 block h-2">
          <span className="absolute top-0 size-0 -translate-x-1/2 border-x-[5px] border-b-[6px] border-x-transparent border-b-ink-100" style={{ left: `${levelPos(score)}%` }} />
        </span>
      )}
    </span>
  );
}

/** The same five slots with a dot per month: the latest filled, earlier ones hollow, joined by a line. Over the season. */
export function LevelTrend({ scores, label, goal }: { scores: (number | null)[]; label: string; /** Season goal: a dashed line from the latest dot to the flag, and a tick where the goal needs it now. */ goal?: { target: number; expected: number | null } | null }) {
  const pts = scores.flatMap((s, i) => (s == null ? [] : [{ s, i }]));
  const last = pts[pts.length - 1];
  return (
    <span className="relative block h-7" role="img" aria-label={label}>
      <span aria-hidden="true" className="absolute inset-0 grid grid-cols-5 gap-1">
        {[0, 1, 2, 3, 4].map((i) => (
          <span key={i} className="rounded-md border border-border-100" />
        ))}
      </span>
      {pts.length > 1 && (
        <svg aria-hidden="true" className="absolute inset-0 size-full" viewBox="0 0 100 10" preserveAspectRatio="none">
          <polyline points={pts.map((p) => `${levelPos(p.s)},5`).join(' ')} fill="none" stroke="var(--rink-100)" strokeWidth="2" vectorEffect="non-scaling-stroke" opacity="0.6" />
        </svg>
      )}
      {goal && last && (
        <svg aria-hidden="true" className="absolute inset-0 size-full" viewBox="0 0 100 10" preserveAspectRatio="none">
          <line x1={levelPos(last.s)} y1="5" x2={levelPos(goal.target)} y2="5" stroke="var(--ink-200)" strokeWidth="1" strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
        </svg>
      )}
      {goal?.expected != null && <span aria-hidden="true" className="absolute inset-y-0 w-[3px] -translate-x-1/2 rounded-sm bg-ink-100" style={{ left: `${levelPos(goal.expected)}%` }} />}
      {goal && <Flag className="pointer-events-none absolute top-1/2 -translate-x-0.5 -translate-y-1/2" style={{ left: `${levelPos(goal.target)}%` }} />}
      {pts.map((p) => (
        <span
          key={p.i}
          aria-hidden="true"
          className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full ${p === last ? 'size-4 bg-rink-100 ring-2 ring-surface-100' : 'size-2.5 border-2 border-rink-100 bg-surface-100'}`}
          style={{ left: `${levelPos(p.s)}%` }}
        />
      ))}
    </span>
  );
}

/** The key above a list of bars: which slot is which level. Sits in the same columns as the rows. */
export function LevelLegend({ children }: { children?: React.ReactNode }) {
  return (
    <div className="grid grid-cols-1 gap-x-4 gap-y-1 pb-2 sm:grid-cols-[160px_minmax(0,1fr)_88px] sm:items-end">
      <span className="text-[13px] text-ink-200 sm:col-start-1">{children}</span>
      <span aria-hidden="true" className="grid grid-cols-5 gap-1 text-center font-mono text-[11px] text-ink-200 sm:col-start-2">
        {[1, 2, 3, 4, 5].map((n) => (
          <span key={n}>{n}</span>
        ))}
      </span>
    </div>
  );
}
