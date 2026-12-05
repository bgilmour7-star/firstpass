import Link from "next/link";
import { requireAnalytics } from "@/lib/auth";
import { getConversionsStore } from "@/lib/conversions/store";
import {
  ACCOUNT_STEPS,
  accountFunnel,
  channelOfAccount,
  dailyCounts,
  filterAccounts,
  change,
  stepReached,
  type AccountRow,
} from "@/lib/conversions/summary";
import { CHANNELS, vanDay } from "@/lib/site/summary";
import { shortDay as shortTime } from "../survey/load";

/** A YYYY-MM-DD day as “Nov 16”. Noon UTC, so the Vancouver zone can't push it back a day. */
const shortDay = (d: string) => shortTime(`${d}T12:00:00Z`);

export const dynamic = "force-dynamic";

// Admin → Conversions → Accounts (decision 0066). Brett only. Every filter is a link or a GET form, so the
// view lives in the address. Counts sit beside percentages because the numbers are small.

/** Open sign-up day (decision 0033): nothing before it is a conversion. */
const OPEN = "2026-11-16";
const PRESETS = [
  ["7", "Last 7 days"],
  ["30", "Last 30 days"],
  ["90", "Last 90 days"],
  ["all", "Since open sign-up"],
] as const;
type Params = {
  range?: string;
  channel?: string;
  stuck?: string;
  internal?: string;
  q?: string;
};
type Raw = { [K in keyof Params]?: string | string[] };
const one = (v?: string | string[]) => (Array.isArray(v) ? v[0] : v);

function href(p: Params, patch: Partial<Params>) {
  const next = { ...p, ...patch };
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(next)) if (v) qs.set(k, v);
  const s = qs.toString();
  return `/admin/conversions${s ? `?${s}` : ""}`;
}

const chip = (on: boolean) =>
  `inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3.5 text-sm ${on ? "border-rink-100 bg-surface-200 font-semibold text-ink-100" : "border-border-100 text-ink-200 hover:text-ink-100"}`;

export default async function ConversionsPage({
  searchParams,
}: {
  searchParams: Promise<Raw>;
}) {
  await requireAnalytics("/admin/conversions");
  const raw = await searchParams;
  const p: Params = {
    range: one(raw.range),
    channel: one(raw.channel)?.slice(0, 40),
    stuck: one(raw.stuck),
    internal: one(raw.internal),
    q: one(raw.q)?.slice(0, 20),
  };
  const range = PRESETS.some(([k]) => k === p.range)
    ? (p.range as string)
    : "30";
  const to = vanDay(new Date());
  const span = range === "all" ? 0 : Number(range);
  const rawFrom = span
    ? vanDay(new Date(Date.now() - (span - 1) * 86_400_000))
    : OPEN;
  const from = rawFrom < OPEN ? OPEN : rawFrom;
  const stuck =
    p.stuck !== undefined && /^[0-3]$/.test(p.stuck)
      ? Number(p.stuck)
      : undefined;
  const includeInternal = p.internal === "1";

  let all: AccountRow[] = [];
  let missing = false;
  try {
    all = await (await getConversionsStore()).accounts();
  } catch (e) {
    if (e instanceof Error && e.message === "conversions-migration-missing")
      missing = true;
    else throw e;
  }

  const inRange = filterAccounts(all, { from, to, internal: includeInternal });
  const funnel = accountFunnel(inRange);
  const rows = filterAccounts(all, {
    from,
    to,
    internal: includeInternal,
    channel: p.channel,
    stuck,
    q: p.q,
  });
  // The period before this one, same length, for "↑ 12%".
  const days = dailyCounts(
    inRange.map((r) => r.createdOn),
    from,
    to,
  );
  const prevTo = vanDay(new Date(Date.parse(`${from}T12:00:00Z`) - 86_400_000));
  const prevFrom = vanDay(
    new Date(Date.parse(`${from}T12:00:00Z`) - days.length * 86_400_000),
  );
  const prev =
    prevFrom >= OPEN
      ? filterAccounts(all, {
          from: prevFrom,
          to: prevTo,
          internal: includeInternal,
        }).length
      : 0;
  const delta = change(inRange.length, prev);

  const channels = [...CHANNELS, "Invited to a team", "Not traced"]
    .map((c) => ({
      c,
      n: inRange.filter((r) => channelOfAccount(r) === c).length,
    }))
    .filter((x) => x.n > 0);
  const applied = [
    p.channel && { label: p.channel, clear: href(p, { channel: undefined }) },
    stuck !== undefined && {
      label: `Stuck at “${ACCOUNT_STEPS[stuck]}”`,
      clear: href(p, { stuck: undefined }),
    },
    p.q && { label: `Code “${p.q}”`, clear: href(p, { q: undefined }) },
  ].filter(Boolean) as { label: string; clear: string }[];

  // Trend: running total of accounts across the period.
  const W = 640,
    H = 150,
    L = 8,
    R = 8,
    T = 10,
    B = 22;
  let run = 0;
  const cum = days.map((d) => (run += d.count));
  const max = Math.max(run, 1);
  const x = (i: number) =>
    L + (days.length <= 1 ? 0 : (i / (days.length - 1)) * (W - L - R));
  const y = (v: number) => T + (1 - v / max) * (H - T - B);
  const path = cum
    .map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`)
    .join("");

  const th = "border-b border-border-100 pb-2 pr-4 font-medium";
  const td = "border-b border-border-100 py-3 pr-4";
  const done = (b: boolean) =>
    b ? (
      <span>Yes</span>
    ) : (
      <span className="text-ink-200">
        <span className="sr-only">No</span>–
      </span>
    );

  return (
    <div className="flex flex-col gap-8 pb-16">
      <div className="flex flex-col gap-1">
        <h1 className="text-[30px] font-bold leading-[1.1]">Conversions</h1>
        <p className="text-sm text-ink-200">
          Visible to Brett only · {shortDay(from)} to {shortDay(to)} ·{" "}
          {includeInternal
            ? "with internal accounts"
            : "without internal accounts"}
        </p>
      </div>

      {missing && (
        <p
          role="status"
          className="rounded-xl border border-border-100 bg-surface-200 p-4 text-sm"
        >
          Conversions needs one more bit of SQL. Run{" "}
          <code className="font-mono">
            supabase/migrations/20261209000000_conversions.sql
          </code>
          , then reload.
        </p>
      )}

      <nav aria-label="Period" className="flex flex-wrap gap-2">
        {PRESETS.map(([k, label]) => (
          <Link
            key={k}
            href={href(p, { range: k === "30" ? undefined : k })}
            aria-current={range === k ? "true" : undefined}
            className={chip(range === k)}
          >
            {label}
          </Link>
        ))}
        <Link
          href={href(p, { internal: includeInternal ? undefined : "1" })}
          aria-current={includeInternal ? "true" : undefined}
          className={chip(includeInternal)}
        >
          Include internal
        </Link>
      </nav>

      {!missing && (
        <>
          <section
            aria-label="Summary"
            className="grid items-stretch gap-6 lg:grid-cols-[minmax(0,320px)_minmax(0,1fr)]"
          >
            <div className="flex flex-col justify-between gap-3 rounded-xl bg-surface-200 p-6">
              <span className="text-sm text-ink-200">Overall conversion</span>
              <span className="font-mono text-[56px] font-medium leading-none tracking-[-0.02em]">
                {funnel.overall}%
              </span>
              <span className="text-sm">
                <span className="font-mono">{funnel.last}</span> of{" "}
                <span className="font-mono">{funnel.first}</span> accounts ran a
                practice
              </span>
              <span className="text-[13px] text-ink-200">
                {delta
                  ? `Accounts made: ${delta} on the period before`
                  : "Nothing to compare with yet"}
              </span>
            </div>
            <div className="flex min-w-0 flex-col gap-1 rounded-xl border border-border-100 p-6">
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-sm text-ink-200">
                  Accounts made, running total
                </span>
                <span className="font-mono text-sm font-semibold">
                  {inRange.length}
                </span>
              </div>
              <svg
                viewBox={`0 0 ${W} ${H}`}
                width="100%"
                role="img"
                aria-label={`${inRange.length} accounts made between ${shortDay(from)} and ${shortDay(to)}.`}
                className="block flex-1 overflow-visible"
              >
                <path
                  d={`M${L} ${y(0)}H${W - R}`}
                  stroke="var(--border-100)"
                  strokeWidth="1"
                />
                {days.length === 1 && (
                  <circle
                    cx={x(0)}
                    cy={y(cum[0])}
                    r="4"
                    fill="var(--rink-100)"
                  />
                )}
                {days.length > 0 && (
                  <path
                    d={path}
                    fill="none"
                    stroke="var(--rink-100)"
                    strokeWidth="2"
                    strokeLinejoin="round"
                  />
                )}
                <g fill="var(--ink-200)" fontSize="15">
                  <text x={L} y={H - 6}>
                    {shortDay(from)}
                  </text>
                  <text x={W - R} y={H - 6} textAnchor="end">
                    {shortDay(to)}
                  </text>
                </g>
                {days.map((d, i) => (
                  <rect
                    key={d.day}
                    x={x(i) - 4}
                    y={T}
                    width={8}
                    height={H - T - B}
                    fill="transparent"
                  >
                    <title>{`${shortDay(d.day)}: ${d.count} made, ${cum[i]} so far`}</title>
                  </rect>
                ))}
              </svg>
            </div>
          </section>

          <section
            aria-labelledby="funnel-title"
            className="flex flex-col gap-3"
          >
            <h2 id="funnel-title" className="text-lg font-semibold">
              Where accounts get stuck
            </h2>
            <ol className="flex flex-col">
              {funnel.steps.map((s, i) => (
                <li key={s.label}>
                  {s.lost !== null && (
                    <p className="ml-4 border-l border-border-100 py-1.5 pl-4 font-mono text-[13px] text-ink-200">
                      <span className="sr-only">
                        {s.lost} lost, {s.lostPct} percent of the step
                        before:{" "}
                      </span>
                      <span aria-hidden="true">
                        −{s.lost} · {s.lostPct}%
                      </span>
                    </p>
                  )}
                  <Wrap
                    link={
                      i < funnel.steps.length - 1
                        ? href(p, {
                            stuck: stuck === i ? undefined : String(i),
                          })
                        : null
                    }
                    on={stuck === i}
                  >
                    <span className="flex items-baseline justify-between gap-3 text-sm">
                      <span className="font-medium">{s.label}</span>
                      <span>
                        <span className="font-mono font-semibold">
                          {s.count}
                        </span>{" "}
                        <span className="font-mono text-ink-200">
                          · {s.ofFirst}%
                        </span>
                      </span>
                    </span>
                    <span
                      aria-hidden="true"
                      className="h-2 rounded-full bg-surface-300"
                    >
                      <span
                        className="block h-2 rounded-full bg-rink-100"
                        style={{ width: `${s.ofFirst}%` }}
                      />
                    </span>
                  </Wrap>
                </li>
              ))}
            </ol>
            <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1 border-t border-border-100 pt-3.5 text-sm">
              <span className="whitespace-nowrap">Total fall-off</span>
              <b className="font-mono">{funnel.totalFallOff}%</b>
              <span className="text-ink-200">
                {funnel.first - funnel.last} of {funnel.first} accounts never
                ran a practice
              </span>
            </p>
            <p className="text-[13px] text-ink-200">
              Select a step to list the accounts that got there and went no
              further. Small numbers: read the counts, not just the percentages.
            </p>
          </section>

          <section aria-label="Filters" className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {channels.map(({ c, n }) => (
                <Link
                  key={c}
                  href={href(p, { channel: p.channel === c ? undefined : c })}
                  aria-current={p.channel === c ? "true" : undefined}
                  className={chip(p.channel === c)}
                >
                  {c} <span className="font-mono text-xs">{n}</span>
                </Link>
              ))}
              <form
                action="/admin/conversions"
                method="get"
                className="ml-auto flex items-center gap-2"
              >
                {(["range", "channel", "stuck", "internal"] as const).map(
                  (k) =>
                    p[k] ? (
                      <input key={k} type="hidden" name={k} value={p[k]} />
                    ) : null,
                )}
                <label htmlFor="q" className="sr-only">
                  Search by research code
                </label>
                <input
                  id="q"
                  name="q"
                  defaultValue={p.q ?? ""}
                  placeholder="Code, e.g. c-0104"
                  className="min-h-11 rounded-lg border border-border-100 bg-surface-100 px-3 font-mono text-sm"
                />
                <button className="min-h-11 rounded-lg border border-border-100 px-3.5 text-sm">
                  Search
                </button>
              </form>
            </div>
            {applied.length > 0 && (
              <ul className="flex flex-wrap gap-2" aria-label="Applied filters">
                {applied.map((a) => (
                  <li key={a.label}>
                    <Link
                      href={a.clear}
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-surface-300 px-3 text-[13px]"
                      aria-label={`Remove ${a.label}`}
                    >
                      {a.label} <span aria-hidden="true">×</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section
            aria-labelledby="accounts-title"
            className="flex flex-col gap-2"
          >
            <h2 id="accounts-title" className="text-lg font-semibold">
              Accounts{" "}
              <span className="font-mono text-sm font-normal text-ink-200">
                {rows.length}
              </span>
            </h2>
            {rows.length === 0 ? (
              <p className="text-sm text-ink-200">
                No accounts match.{" "}
                {applied.length
                  ? "Remove a filter above."
                  : "New accounts appear here."}
              </p>
            ) : (
              <>
                <ul className="flex flex-col md:hidden">
                  {rows.map((r, i) => (
                    <li
                      key={`${r.code}-${i}`}
                      className="border-t border-border-100"
                    >
                      <Wrap
                        link={r.code ? `/admin/coaches/${r.code}` : null}
                        card
                      >
                        <span className="font-semibold text-rink-100">
                          <span className="font-mono">
                            {r.code ?? "No code"}
                          </span>{" "}
                          <span className="text-xs font-normal text-ink-200">
                            {shortDay(r.createdOn)}
                            {r.internal ? " · internal" : ""}
                          </span>
                        </span>
                        <span className="text-[13px] text-ink-200">
                          {channelOfAccount(r)} ·{" "}
                          {ACCOUNT_STEPS[stepReached(r)]}
                        </span>
                        <span className="font-mono text-xs text-ink-200">
                          {[
                            r.firstTeamOn && `Team ${shortDay(r.firstTeamOn)}`,
                            r.firstPracticeOn &&
                              `Ran ${shortDay(r.firstPracticeOn)}`,
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </span>
                      </Wrap>
                    </li>
                  ))}
                </ul>
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full border-collapse text-sm">
                    <thead>
                      <tr className="text-left text-ink-200">
                        {[
                          "Account",
                          "Made",
                          "Came from",
                          "Team",
                          "Planned",
                          "Ran a practice",
                        ].map((h) => (
                          <th key={h} scope="col" className={th}>
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((r, i) => (
                        <tr key={`${r.code}-${i}`}>
                          <td className={`${td} font-mono`}>
                            {r.code ? (
                              <Link
                                href={`/admin/coaches/${r.code}`}
                                className="text-rink-100 hover:underline"
                              >
                                {r.code}
                              </Link>
                            ) : (
                              "–"
                            )}
                            {r.internal && (
                              <span className="ml-2 font-body text-xs text-ink-200">
                                internal
                              </span>
                            )}
                          </td>
                          <td className={`${td} font-mono`}>
                            {shortDay(r.createdOn)}
                          </td>
                          <td className={td}>{channelOfAccount(r)}</td>
                          <td className={`${td} font-mono`}>
                            {r.firstTeamOn ? (
                              shortDay(r.firstTeamOn)
                            ) : (
                              <span className="text-ink-200">–</span>
                            )}
                          </td>
                          <td className={td}>{done(r.planned)}</td>
                          <td className={`${td} font-mono`}>
                            {r.firstPracticeOn ? (
                              shortDay(r.firstPracticeOn)
                            ) : (
                              <span className="text-ink-200">–</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </section>
        </>
      )}
    </div>
  );
}

/** A funnel step or phone card: a link when it has somewhere to go, else a plain block. */
function Wrap({
  link,
  on,
  card,
  children,
}: {
  link: string | null;
  on?: boolean;
  card?: boolean;
  children: React.ReactNode;
}) {
  const cls = card
    ? "flex min-h-16 flex-col justify-center gap-0.5 py-3"
    : `flex min-h-14 flex-col justify-center gap-1.5 rounded-lg px-4 py-2 ${on ? "bg-surface-200" : ""} ${link ? "hover:bg-surface-200" : ""}`;
  return link ? (
    <Link href={link} aria-current={on ? "true" : undefined} className={cls}>
      {children}
    </Link>
  ) : (
    <div className={cls}>{children}</div>
  );
}
