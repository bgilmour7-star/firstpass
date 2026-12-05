import Link from 'next/link';
import { ANNOTATIONS } from '@/lib/conversions/annotations';
import { hrefFor, type Params } from '@/lib/conversions/params';
import { weeklyCounts, type Funnel } from '@/lib/conversions/summary';
import { shortDay as shortTime } from '../research/load';

/** A YYYY-MM-DD day as “Nov 16”. Noon UTC, so the Vancouver zone can't push it back a day. */
export const shortDay = (d: string) => shortTime(`${d}T12:00:00Z`);

export const chip = (on: boolean) => `inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3.5 text-sm ${on ? 'border-rink-100 bg-surface-200 font-semibold text-ink-100' : 'border-border-100 text-ink-200 hover:text-ink-100'}`;
export const th = 'border-b border-border-100 pb-2 pr-4 font-medium';
export const td = 'border-b border-border-100 py-3 pr-4 align-top';

export function Yes({ on }: { on: boolean }) {
  return on ? <span>Yes</span> : <span className="text-ink-200"><span className="sr-only">No</span>–</span>;
}

export function MissingSql() {
  return (
    <p role="status" className="rounded-xl border border-border-100 bg-surface-200 p-4 text-sm">
      Conversions needs two bits of SQL. Run <code className="font-mono">supabase/migrations/20261209000000_conversions.sql</code> then <code className="font-mono">20261209010000_conversions_detail.sql</code>, then reload.
    </p>
  );
}

/** Title and the line under it; `children` sit on the right (period and export). */
export function Heading({ title, sub, children }: { title: string; sub: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div className="flex flex-col gap-1">
        <h1 className="text-[30px] font-bold leading-[1.1]">{title}</h1>
        <p className="text-sm text-ink-200">{sub}</p>
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}

export function ExportButton({ href }: { href: string }) {
  return (
    <Link href={href} prefetch={false} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border-200 bg-surface-200 px-5 text-sm font-medium hover:bg-surface-300">
      <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2v8m0 0L5 7m3 3 3-3M3 13h10" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
      Export CSV
    </Link>
  );
}

/** Tabs at the top of a section, each with a count beside it. */
export function SectionTabs({ label, items, active }: { label: string; items: { key: string; label: string; href: string; count: number }[]; active: string }) {
  return (
    <nav aria-label={label} className="flex gap-6 overflow-x-auto border-b border-border-100 text-sm">
      {items.map((t) => (
        <Link key={t.key} href={t.href} aria-current={active === t.key ? 'page' : undefined} className={`-mb-px inline-flex min-h-11 shrink-0 items-center gap-2 border-b-2 ${active === t.key ? 'border-ink-100 font-semibold text-ink-100' : 'border-transparent text-ink-200 hover:text-ink-100'}`}>
          {t.label} <span className="font-mono text-xs text-ink-200">{t.count}</span>
        </Link>
      ))}
    </nav>
  );
}

/** Accounts, Teams and Associations with a count beside each. */
export function ViewTabs({ active, counts }: { active: 'accounts' | 'teams' | 'associations'; counts: { accounts: number; teams: number; associations: number } }) {
  return (
    <SectionTabs
      label="Conversions views"
      active={active}
      items={[
        { key: 'accounts', label: 'Accounts', href: '/admin/conversions', count: counts.accounts },
        { key: 'teams', label: 'Teams', href: '/admin/conversions/teams', count: counts.teams },
        { key: 'associations', label: 'Associations', href: '/admin/conversions/associations', count: counts.associations },
      ]}
    />
  );
}

/** Four pips along a line: how far someone got. The label says it in words. */
export function Pips({ reached, total = 4, label }: { reached: number; total?: number; label: string }) {
  return (
    <span className="flex flex-col gap-1.5">
      <span aria-hidden="true" className="flex items-center">
        {Array.from({ length: total }, (_, i) => (
          <span key={i} className="flex items-center">
            {i > 0 && <span className={`h-0.5 w-3 ${i <= reached ? 'bg-rink-100' : 'bg-border-200'}`} />}
            <span className={`size-2.5 rounded-full border-2 border-rink-100 ${i <= reached ? 'bg-rink-100' : 'bg-surface-100'}`} />
          </span>
        ))}
      </span>
      <span className="text-[13px]">{label}</span>
    </span>
  );
}

const nice = (n: number) => {
  const step = n <= 4 ? 1 : n <= 8 ? 2 : n <= 20 ? 4 : n <= 40 ? 10 : Math.ceil(n / 4 / 10) * 10;
  return { step, max: Math.max(step * 4, Math.ceil(n / step) * step) };
};

/** The running total (a step line with a dot on each day something happened) or new each week (bars), with the marked dates. */
export function TrendChart({ title, noun, days, from, to, mode, p, base }: { title: string; noun: string; days: { day: string; count: number }[]; from: string; to: string; mode: 'total' | 'weekly'; p: Params; base: string }) {
  const W = 760, H = 300, L = 44, R = 28, T = 34, B = 34;
  let run = 0;
  const cum = days.map((d) => (run += d.count));
  const weeks = weeklyCounts(days);
  const top = mode === 'total' ? run : Math.max(...weeks.map((w) => w.count), 0);
  const { step, max } = nice(top);
  const x = (i: number) => L + (days.length <= 1 ? 0 : (i / (days.length - 1)) * (W - L - R));
  const y = (v: number) => T + (1 - v / max) * (H - T - B);
  const ticks = Array.from({ length: max / step + 1 }, (_, i) => i * step);
  let path = '';
  cum.forEach((v, i) => {
    path += i === 0 ? `M${x(0).toFixed(1)} ${y(v).toFixed(1)}` : `H${x(i).toFixed(1)}V${y(v).toFixed(1)}`;
  });
  const labels = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(f * (days.length - 1))).filter((v, i, a) => a.indexOf(v) === i);
  const marks = ANNOTATIONS.map((a) => ({ ...a, i: days.findIndex((d) => d.day === a.date) })).filter((a) => a.i >= 0);
  const bw = Math.max(6, ((W - L - R) / Math.max(weeks.length, 1)) * 0.6);
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">{title}</h2>
        <div role="group" aria-label="Chart type" className="inline-flex rounded-full border border-border-200 p-0.5 text-sm">
          {([['total', 'Running total'], ['weekly', 'New each week']] as const).map(([k, label]) => (
            <Link key={k} href={hrefFor(base, p, { chart: k === 'total' ? undefined : k })} aria-current={mode === k ? 'true' : undefined} className={`inline-flex min-h-10 items-center rounded-full px-4 ${mode === k ? 'bg-ink-100 font-semibold text-surface-100' : 'text-ink-200 hover:text-ink-100'}`}>
              {label}
            </Link>
          ))}
        </div>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={`${noun}, ${mode === 'total' ? 'running total' : 'new each week'}: ${run} between ${shortDay(from)} and ${shortDay(to)}.`} className="block overflow-visible">
        {ticks.map((t) => (
          <g key={t}>
            <path d={`M${L} ${y(t)}H${W - R}`} stroke="var(--border-100)" strokeWidth="1" />
            <text x={L - 10} y={y(t) + 5} textAnchor="end" fontSize="15" fill="var(--ink-200)">{t}</text>
          </g>
        ))}
        {marks.map((a, k) => {
          // A mark with another close after it labels to its left, so the two never overlap.
          const crowded = marks[k + 1] && x(marks[k + 1].i) - x(a.i) < 150;
          return (
            <g key={a.date}>
              <path d={`M${x(a.i)} ${T - 6}V${H - B}`} stroke="var(--ink-200)" strokeWidth="1.5" strokeDasharray="2 4" />
              <text x={crowded ? x(a.i) - 6 : x(a.i) + 6} y={T - 12} fontSize="15" textAnchor={crowded ? 'end' : 'start'} fill="var(--ink-100)">{a.label}</text>
            </g>
          );
        })}
        {mode === 'total' ? (
          <>
            <path d={path} fill="none" stroke="var(--rink-100)" strokeWidth="2.5" strokeLinejoin="round" />
            {days.map((d, i) => d.count > 0 && <circle key={d.day} cx={x(i)} cy={y(cum[i])} r="4.5" fill="var(--surface-100)" stroke="var(--rink-100)" strokeWidth="2.5"><title>{`${shortDay(d.day)}: ${d.count} new, ${cum[i]} so far`}</title></circle>)}
            {days.length > 0 && <circle cx={x(days.length - 1)} cy={y(run)} r="5.5" fill="var(--rink-100)" />}
            {days.length > 0 && <text x={x(days.length - 1)} y={y(run) - 12} textAnchor="end" fontSize="16" fontWeight="600" fill="var(--ink-100)">{run}</text>}
          </>
        ) : (
          weeks.map((w, i) => {
            const cx = L + ((i + 0.5) / weeks.length) * (W - L - R);
            return (
              <g key={w.week}>
                <rect x={cx - bw / 2} y={y(w.count)} width={bw} height={Math.max(0, H - B - y(w.count))} rx="3" fill="var(--rink-100)"><title>{`Week of ${shortDay(w.week)}: ${w.count}`}</title></rect>
                {w.count > 0 && <text x={cx} y={y(w.count) - 6} textAnchor="middle" fontSize="14" fill="var(--ink-100)">{w.count}</text>}
              </g>
            );
          })
        )}
        <g fill="var(--ink-200)" fontSize="15">
          {labels.map((i, k) => (
            <text key={i} x={x(i)} y={H - 8} textAnchor={k === 0 ? 'start' : k === labels.length - 1 ? 'end' : 'middle'}>{k === labels.length - 1 && days[i]?.day === to ? 'Today' : shortDay(days[i].day)}</text>
          ))}
        </g>
      </svg>
      <table className="sr-only">
        <caption>{noun} per day</caption>
        <tbody>{days.filter((d) => d.count > 0).map((d) => <tr key={d.day}><th scope="row">{shortDay(d.day)}</th><td>{d.count}</td></tr>)}</tbody>
      </table>
    </div>
  );
}

/** The left card: the count, how it moved against the 30 days before, and overall conversion. */
export function HeaderCard({ label, total, recent, funnel, overallOf }: { label: string; total: number; recent: { now: number; before: number }; funnel: Funnel; overallOf: string }) {
  const { now, before } = recent;
  const up = now > before, down = now < before;
  return (
    <div className="flex flex-col gap-5 self-start">
      <div className="flex flex-col gap-2">
        <span className="text-sm text-ink-200">{label}</span>
        <span className="font-mono text-[72px] font-medium leading-none tracking-[-0.03em]">{total}</span>
        <span className={`text-sm font-medium ${up ? 'text-good-100' : 'text-ink-200'}`}>
          <span aria-hidden="true">{up ? '↑ ' : down ? '↓ ' : ''}</span>
          {now} in the last 30 days{before > 0 || now > 0 ? `, ${up ? 'up from' : down ? 'down from' : 'same as the'} ${before}${up || down ? '' : ' before'}` : ''}
        </span>
      </div>
      <div className="flex flex-col gap-2 border-t border-border-100 pt-5">
        <span className="text-sm text-ink-200">Overall conversion</span>
        <span className="font-mono text-[56px] font-medium leading-none tracking-[-0.03em]">{funnel.overall}%</span>
        <span className="text-sm"><span className="font-mono">{funnel.last}</span> of <span className="font-mono">{funnel.first}</span> {overallOf}</span>
      </div>
    </div>
  );
}

/** The funnel across the page: a pip per step, what each step lost, the count, and the total at the bottom. Steps filter the table. */
export function FunnelPips({ funnel, base, p, stuck, noun, extra }: { funnel: Funnel; base: string; p: Params; stuck?: number; noun: string; extra?: { label: string; count: number; of: number } }) {
  const n = funnel.steps.length;
  return (
    <section aria-labelledby="funnel-title" className="flex flex-col gap-4">
      <h2 id="funnel-title" className="sr-only">Where {noun} get stuck</h2>
      <ol className={`grid gap-y-6 sm:grid-cols-2 ${extra ? 'lg:grid-cols-[repeat(4,minmax(0,1fr))_minmax(0,1.1fr)]' : n === 5 ? 'lg:grid-cols-5' : 'lg:grid-cols-4'}`}>
        {funnel.steps.map((s, i) => {
          const link = i < n - 1 ? hrefFor(base, p, { stuck: stuck === i ? undefined : String(i) }) : null;
          const body = (
            <>
              <span aria-hidden="true" className="flex min-h-6 items-center gap-2">
                <span className={`shrink-0 rounded-full bg-rink-100 ${i === 0 ? 'size-5' : 'size-3.5'}`} />
                {i < n - 1 && <FunnelGap next={funnel.steps[i + 1]} />}
              </span>
              <span className="text-sm font-medium">{s.label}</span>
              <span className="font-mono text-[40px] font-medium leading-none">{s.count}</span>
              <span className="text-sm text-ink-200">{s.ofFirst}% of {noun}</span>
              {i > 0 && <span className="sr-only">{s.lost} lost, {s.lostPct} percent of the step before.</span>}
            </>
          );
          const cls = `flex flex-col gap-2 rounded-lg px-1 py-1 ${stuck === i ? 'bg-surface-200' : ''} ${link ? 'hover:bg-surface-200' : ''}`;
          return <li key={s.label}>{link ? <Link href={link} aria-current={stuck === i ? 'true' : undefined} className={cls}>{body}</Link> : <div className={cls}>{body}</div>}</li>;
        })}
        {extra && (
          <li className="flex flex-col gap-2 border-border-100 px-1 py-1 lg:border-l lg:pl-6">
            <span aria-hidden="true" className="flex min-h-6 items-center"><span className="size-3.5 rounded-full border-2 border-rink-100 bg-surface-100" /></span>
            <span className="text-sm font-medium">{extra.label}</span>
            <span className="font-mono text-[40px] font-medium leading-none">{extra.count}</span>
            <span className="text-sm text-ink-200">{Math.round((extra.count / Math.max(extra.of, 1)) * 100)}% of {noun}</span>
          </li>
        )}
      </ol>
      <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1 border-t border-border-100 pt-4 text-sm">
        <span className="whitespace-nowrap font-semibold">Total fall-off</span>
        <b className="font-mono text-lg">{funnel.totalFallOff}%</b>
        <span className="text-ink-200">{funnel.first - funnel.last} of {funnel.first} {noun} never got to the last step</span>
      </p>
    </section>
  );
}

function FunnelGap({ next }: { next: { lost: number | null; lostPct: number | null } }) {
  return (
    <span className="flex min-w-0 flex-1 items-center gap-2 font-mono text-[13px] text-ink-200">
      <span className="h-0 flex-1 border-t-2 border-dashed border-border-200" />
      <span className="whitespace-nowrap">−{next.lost} · {next.lostPct}%</span>
      <span className="h-0 flex-1 border-t-2 border-dashed border-border-200" />
    </span>
  );
}

export function Applied({ items, clearAll }: { items: { label: string; clear: string }[]; clearAll?: string }) {
  if (!items.length) return null;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-[13px] text-ink-200">{items.length} filter{items.length === 1 ? '' : 's'} applied</span>
      <ul className="flex flex-wrap gap-2" aria-label="Applied filters">
        {items.map((a) => (
          <li key={a.label}>
            <Link href={a.clear} className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-surface-300 px-3 text-[13px]" aria-label={`Remove ${a.label}`}>
              {a.label} <span aria-hidden="true">×</span>
            </Link>
          </li>
        ))}
      </ul>
      {clearAll && <Link href={clearAll} className="inline-flex min-h-11 items-center px-2 text-[13px] text-rink-100 hover:underline">Clear all</Link>}
    </div>
  );
}

/** The Hide internal switch, with how many it hides. A link, so the view stays in the address. */
export function InternalSwitch({ on, count, href, label = 'Hide internal' }: { on: boolean; count: number; href: string; label?: string }) {
  return (
    <Link href={href} role="switch" aria-checked={on} className="inline-flex min-h-11 items-center gap-3 text-sm">
      <span aria-hidden="true" className={`flex h-6 w-11 items-center rounded-full px-0.5 ${on ? 'justify-end bg-rink-100' : 'justify-start bg-border-200'}`}>
        <span className="size-5 rounded-full bg-surface-100" />
      </span>
      {label} <span className="font-mono text-xs text-ink-200">{count}</span>
    </Link>
  );
}

export function SortHeader({ label, k, current, href, align }: { label: string; k: string; current: string; href: string; align?: 'right' }) {
  return (
    <th scope="col" aria-sort={current === k ? 'descending' : 'none'} className={`${th} ${align === 'right' ? 'text-right' : ''}`}>
      <Link href={href} className={`inline-flex min-h-11 items-center gap-1 ${current === k ? 'font-semibold text-ink-100' : 'hover:text-ink-100'}`}>
        {label} {current === k && <span aria-hidden="true">↓</span>}
      </Link>
    </th>
  );
}
