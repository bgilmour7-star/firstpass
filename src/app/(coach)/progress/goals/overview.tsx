import Link from 'next/link';
import type { Status } from '@/lib/progress/pace';
import { gapWords } from '@/lib/progress/goal-target';
import { Lane } from '@/components/progress-lanes';
import { LinkButton } from '@/components/ui/button';
import type { ProgressRow } from '@/lib/home/progress-view';

const COLS = 'grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-2 sm:grid-cols-[150px_minmax(0,1fr)_56px]';

const wordOf = (s: Status | null, now: number, target: number) => {
  if (s === 'reached') return now > target + 0.05 ? 'Above the goal' : 'Goal reached';
  if (s === 'ahead') return 'Ahead';
  if (s === 'on-pace') return 'On pace';
  return 'Behind';
};

/** The goals overview: summary, every skill's lane and status, legend. Read only (decision 0072). */
export function GoalsOverview({ rows, isHead }: { rows: ProgressRow[]; isHead: boolean }) {
  const set = rows.filter((r) => r.goal);
  const count = (f: (s: Status | null) => boolean) => set.filter((r) => f(r.goal!.status)).length;
  const behind = count((s) => s === 'behind' || s === 'short');
  const onPace = count((s) => s === 'on-pace');
  const ahead = count((s) => s === 'ahead');
  const reached = count((s) => s === 'reached');
  const ends = set.map((r) => r.goal!.byDate).sort()[0];
  const endsWords = ends ? new Date(`${ends}T12:00:00`).toLocaleDateString('en-CA', { month: 'long', day: 'numeric' }) : null;
  const scale = (
    <div aria-hidden="true" className={`${COLS} pb-1.5`}>
      <span className="hidden sm:block" />
      <span className="col-span-2 grid grid-cols-5 gap-1 text-center font-mono text-[11px] text-ink-200 sm:col-span-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <span key={n}>{n}</span>
        ))}
      </span>
      <span className="hidden sm:block" />
    </div>
  );

  return (
    <>
      <section aria-label="Summary" className="flex flex-col gap-3">
        {set.length === 0 ? (
          <>
            <h2 className="text-[17px] font-semibold">No season goals yet</h2>
            <p className="max-w-xl text-sm leading-6 text-ink-200">
              {isHead ? 'Pick the score you’d like the team to reach by the end of the season, for each skill you want to grow: one, a few or all seven. Plans lean toward goals that fall behind.' : 'Your head coach sets the team’s season goals. Here is where each skill stands.'}
            </p>
            {isHead && (
              <LinkButton href="/progress/goals?edit=1" size="lg" className="self-start">
                Set season goals
              </LinkButton>
            )}
          </>
        ) : (
          <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-[17px] font-semibold">
                {set.length} of 7 skills {set.length === 1 ? 'has' : 'have'} a goal
              </h2>
              <p className="mt-1 flex flex-wrap gap-x-3 text-sm">
                {behind > 0 && <span className="text-warn-text">{behind} behind</span>}
                {onPace > 0 && <span className="text-ink-200">{onPace} on pace</span>}
                {ahead > 0 && <span className="text-good-text">{ahead} ahead</span>}
                {reached > 0 && <span className="text-good-text">{reached} reached</span>}
                {endsWords && <span className="text-ink-200">· season ends {endsWords}</span>}
              </p>
            </div>
            {isHead && (
              <LinkButton href="/progress/goals?edit=1">Edit goals</LinkButton>
            )}
          </div>
        )}
      </section>
      <section aria-label="Every skill">
        {scale}
        <ul>
          {rows.map((r) => {
            const g = r.goal;
            const bad = g && (g.status === 'behind' || g.status === 'short');
            return (
              <li key={r.attribute} className={`${COLS} items-center ${bad ? '-mx-3 rounded-lg bg-surface-200 px-3 py-3.5' : 'border-t border-border-100 py-3.5'}`}>
                <b className="font-display text-base">{r.attribute}</b>
                <span className="font-mono text-2xl sm:order-3 sm:text-center">{r.now == null ? '–' : r.now.toFixed(1)}</span>
                <span className="col-span-2 sm:order-2 sm:col-span-1">
                  <Lane row={r} />
                </span>
                {g && r.now != null && (
                  <span className="col-span-2 flex items-baseline justify-between gap-3 text-[13px] sm:order-4 sm:col-start-2 sm:col-span-1">
                    <span className={bad ? 'text-warn-text' : g.status === 'ahead' || g.status === 'reached' ? 'text-good-text' : 'text-ink-200'}>
                      {wordOf(g.status, r.now, g.target)} · {r.now <= g.target ? gapWords(r.now, g.target) : `by ${(r.now - g.target).toFixed(1)}`}
                    </span>
                    <span className="font-mono text-ink-200">goal {g.target.toFixed(1)}</span>
                  </span>
                )}
                {!g && isHead && set.length > 0 && (
                  <span className="col-span-2 sm:order-4 sm:col-start-2 sm:col-span-1">
                    <Link href={`/progress/goals?edit=1&skill=${encodeURIComponent(r.attribute)}`} className="inline-flex min-h-11 items-center text-sm text-rink-100 underline underline-offset-2">
                      Add a goal
                    </Link>
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      </section>
      <p className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-ink-200">
        {set.length > 0 && <span>Flag: season goal · tick: where the goal needs it now</span>}
        <span>Hollow dots: earlier months</span>
      </p>
    </>
  );
}