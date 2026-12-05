import Link from 'next/link';
import { PRESETS, hrefFor, type Params } from '@/lib/conversions/params';
import type { Funnel } from '@/lib/conversions/summary';
import { shortDay as shortTime } from '../research/load';

/** A YYYY-MM-DD day as “Nov 16”. Noon UTC, so the Vancouver zone can't push it back a day. */
export const shortDay = (d: string) => shortTime(`${d}T12:00:00Z`);

export const chip = (on: boolean) => `inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3.5 text-sm ${on ? 'border-rink-100 bg-surface-200 font-semibold text-ink-100' : 'border-border-100 text-ink-200 hover:text-ink-100'}`;
export const th = 'border-b border-border-100 pb-2 pr-4 font-medium';
export const td = 'border-b border-border-100 py-3 pr-4';

export function Yes({ on }: { on: boolean }) {
  return on ? <span>Yes</span> : <span className="text-ink-200"><span className="sr-only">No</span>–</span>;
}

/** A funnel step or phone card: a link when it has somewhere to go, else a plain block. */
export function Wrap({ link, on, card, children }: { link: string | null; on?: boolean; card?: boolean; children: React.ReactNode }) {
  const cls = card ? 'flex min-h-16 flex-col justify-center gap-0.5 py-3' : `flex min-h-14 flex-col justify-center gap-1.5 rounded-lg px-4 py-2 ${on ? 'bg-surface-200' : ''} ${link ? 'hover:bg-surface-200' : ''}`;
  return link ? (
    <Link href={link} aria-current={on ? 'true' : undefined} className={cls}>
      {children}
    </Link>
  ) : (
    <div className={cls}>{children}</div>
  );
}

export function Heading({ title, from, to, internal }: { title: string; from: string; to: string; internal: boolean }) {
  return (
    <div className="flex flex-col gap-1">
      <h1 className="text-[30px] font-bold leading-[1.1]">{title}</h1>
      <p className="text-sm text-ink-200">
        Visible to Brett only · {shortDay(from)} to {shortDay(to)} · {internal ? 'with internal accounts' : 'without internal accounts'}
      </p>
    </div>
  );
}

export function MissingSql() {
  return (
    <p role="status" className="rounded-xl border border-border-100 bg-surface-200 p-4 text-sm">
      Conversions needs one more bit of SQL. Run <code className="font-mono">supabase/migrations/20261209000000_conversions.sql</code>, then reload.
    </p>
  );
}

export function Period({ base, p, range, internal }: { base: string; p: Params; range: string; internal: boolean }) {
  return (
    <nav aria-label="Period" className="flex flex-wrap gap-2">
      {PRESETS.map(([k, label]) => (
        <Link key={k} href={hrefFor(base, p, { range: k === '30' ? undefined : k })} aria-current={range === k ? 'true' : undefined} className={chip(range === k)}>
          {label}
        </Link>
      ))}
      <Link href={hrefFor(base, p, { internal: internal ? undefined : '1' })} aria-current={internal ? 'true' : undefined} className={chip(internal)}>
        Include internal
      </Link>
    </nav>
  );
}

/** Overall conversion beside the running-total trend of the main action. Equal height. */
export function Summary({ funnel, noun, made, delta, days, from, to }: { funnel: Funnel; noun: string; made: string; delta: string | null; days: { day: string; count: number }[]; from: string; to: string }) {
  const W = 640, H = 150, L = 8, R = 8, T = 10, B = 22;
  let run = 0;
  const cum = days.map((d) => (run += d.count));
  const max = Math.max(run, 1);
  const x = (i: number) => L + (days.length <= 1 ? 0 : (i / (days.length - 1)) * (W - L - R));
  const y = (v: number) => T + (1 - v / max) * (H - T - B);
  const path = cum.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join('');
  return (
    <section aria-label="Summary" className="grid items-stretch gap-6 lg:grid-cols-[minmax(0,320px)_minmax(0,1fr)]">
      <div className="flex flex-col justify-between gap-3 rounded-xl bg-surface-200 p-6">
        <span className="text-sm text-ink-200">Overall conversion</span>
        <span className="font-mono text-[56px] font-medium leading-none tracking-[-0.02em]">{funnel.overall}%</span>
        <span className="text-sm">
          <span className="font-mono">{funnel.last}</span> of <span className="font-mono">{funnel.first}</span> {noun}
        </span>
        <span className="text-[13px] text-ink-200">{delta ? `${made}: ${delta} on the period before` : 'Nothing to compare with yet'}</span>
      </div>
      <div className="flex min-w-0 flex-col gap-1 rounded-xl border border-border-100 p-6">
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-sm text-ink-200">{made}, running total</span>
          <span className="font-mono text-sm font-semibold">{run}</span>
        </div>
        <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={`${run} ${made.toLowerCase()} between ${shortDay(from)} and ${shortDay(to)}.`} className="block flex-1 overflow-visible">
          <path d={`M${L} ${y(0)}H${W - R}`} stroke="var(--border-100)" strokeWidth="1" />
          {days.length === 1 && <circle cx={x(0)} cy={y(cum[0])} r="4" fill="var(--rink-100)" />}
          {days.length > 0 && <path d={path} fill="none" stroke="var(--rink-100)" strokeWidth="2" strokeLinejoin="round" />}
          <g fill="var(--ink-200)" fontSize="15">
            <text x={L} y={H - 6}>{shortDay(from)}</text>
            <text x={W - R} y={H - 6} textAnchor="end">{shortDay(to)}</text>
          </g>
          {days.map((d, i) => (
            <rect key={d.day} x={x(i) - 4} y={T} width={8} height={H - T - B} fill="transparent">
              <title>{`${shortDay(d.day)}: ${d.count} made, ${cum[i]} so far`}</title>
            </rect>
          ))}
        </svg>
      </div>
    </section>
  );
}

/** The funnel with fall-off at each step and in total. Steps before the last filter the table. */
export function FunnelList({ funnel, base, p, stuck, noun }: { funnel: Funnel; base: string; p: Params; stuck?: number; noun: string }) {
  return (
    <section aria-labelledby="funnel-title" className="flex flex-col gap-3">
      <h2 id="funnel-title" className="text-lg font-semibold">Where {noun} get stuck</h2>
      <ol className="flex flex-col">
        {funnel.steps.map((s, i) => (
          <li key={s.label}>
            {s.lost !== null && (
              <p className="ml-4 border-l border-border-100 py-1.5 pl-4 font-mono text-[13px] text-ink-200">
                <span className="sr-only">{s.lost} lost, {s.lostPct} percent of the step before: </span>
                <span aria-hidden="true">−{s.lost} · {s.lostPct}%</span>
              </p>
            )}
            <Wrap link={i < funnel.steps.length - 1 ? hrefFor(base, p, { stuck: stuck === i ? undefined : String(i) }) : null} on={stuck === i}>
              <span className="flex items-baseline justify-between gap-3 text-sm">
                <span className="font-medium">{s.label}</span>
                <span><span className="font-mono font-semibold">{s.count}</span> <span className="font-mono text-ink-200">· {s.ofFirst}%</span></span>
              </span>
              <span aria-hidden="true" className="h-2 rounded-full bg-surface-300">
                <span className="block h-2 rounded-full bg-rink-100" style={{ width: `${s.ofFirst}%` }} />
              </span>
            </Wrap>
          </li>
        ))}
      </ol>
      <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1 border-t border-border-100 pt-3.5 text-sm">
        <span className="whitespace-nowrap">Total fall-off</span>
        <b className="font-mono">{funnel.totalFallOff}%</b>
        <span className="text-ink-200">{funnel.first - funnel.last} of {funnel.first} never got to the last step</span>
      </p>
      <p className="text-[13px] text-ink-200">Select a step to list those that got there and went no further. Small numbers: read the counts, not just the percentages.</p>
    </section>
  );
}

export function Applied({ items }: { items: { label: string; clear: string }[] }) {
  if (!items.length) return null;
  return (
    <ul className="flex flex-wrap gap-2" aria-label="Applied filters">
      {items.map((a) => (
        <li key={a.label}>
          <Link href={a.clear} className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-surface-300 px-3 text-[13px]" aria-label={`Remove ${a.label}`}>
            {a.label} <span aria-hidden="true">×</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function Download({ href }: { href: string }) {
  return (
    <Link href={href} prefetch={false} className="inline-flex min-h-11 items-center text-sm text-rink-100 hover:underline">
      Download CSV
    </Link>
  );
}
