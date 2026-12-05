import Link from 'next/link';
import type { Funnel } from '@/lib/conversions/summary';

// Asked → answered → wants a call → booked → done, with what each step lost and the total (mock “Research, answers”).
// Wants a call links to the filter of the same name; the rest are plain because there is no filter for them.
const LINKS: Record<string, string> = { 'Wants a call': '/admin/research?f=call' };

export function ResearchFunnel({ funnel }: { funnel: Funnel }) {
  return (
    <section aria-labelledby="research-funnel" className="flex flex-col gap-3">
      <h2 id="research-funnel" className="text-lg font-semibold">Where people drop off</h2>
      <ol className="flex flex-col">
        {funnel.steps.map((s) => {
          const body = (
            <>
              <span className="flex items-baseline justify-between gap-3 text-sm">
                <span className="font-medium">{s.label}</span>
                <span><span className="font-mono font-semibold">{s.count}</span> <span className="font-mono text-ink-200">· {s.ofFirst}%</span></span>
              </span>
              <span aria-hidden="true" className="h-2 rounded-full bg-surface-300">
                <span className="block h-2 rounded-full bg-rink-100" style={{ width: `${s.ofFirst}%` }} />
              </span>
            </>
          );
          const cls = 'flex min-h-14 flex-col justify-center gap-1.5 rounded-lg px-4 py-2';
          return (
            <li key={s.label}>
              {s.lost !== null && (
                <p className="ml-4 border-l border-border-100 py-1.5 pl-4 font-mono text-[13px] text-ink-200">
                  <span className="sr-only">{s.lost} lost, {s.lostPct} percent of the step before: </span>
                  <span aria-hidden="true">−{s.lost} · {s.lostPct}%</span>
                </p>
              )}
              {LINKS[s.label] ? <Link href={LINKS[s.label]} className={`${cls} hover:bg-surface-200`}>{body}</Link> : <div className={cls}>{body}</div>}
            </li>
          );
        })}
      </ol>
      <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1 border-t border-border-100 pt-3.5 text-sm">
        <span className="whitespace-nowrap">Total fall-off</span>
        <b className="font-mono">{funnel.totalFallOff}%</b>
        <span className="text-ink-200">{funnel.first - funnel.last} of {funnel.first} never had a call</span>
      </p>
    </section>
  );
}
