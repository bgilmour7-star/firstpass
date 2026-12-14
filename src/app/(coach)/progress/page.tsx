import { asRun } from "@/lib/plans/checkin";
import Link from "next/link";
import { LinkButton } from "@/components/ui/button";
import { requireTeam } from "@/lib/auth";
import { progressState, reportFor, visible } from "@/lib/progress/load";
import { RemindButton } from "./remind";
import { ProgressTop } from "./tabs";
import { GoalsEditor } from "./goals-editor";
import { getAppStore } from "@/lib/app/store";
import { getProgressStore } from "@/lib/progress/store";
import { goalsView, type GoalView } from "@/lib/progress/goals-view";
import type { Status } from "@/lib/progress/pace";
import {
  GAP_FLAG,
  monthName,
  type AttributeReport,
} from "@/lib/progress/report";
import { ratingCounts, sum } from "@/lib/progress/levelbar";
import {
  ProgressScale,
  MarksLegend,
  ScaleHeader,
} from "@/components/progress/marks";
import { MinutesBar } from "@/components/progress/minutes-bar";
import { monthlyMinutes } from "@/lib/progress/drill-minutes";
import { FOCUS_ATTRIBUTES } from "@/lib/drills/schema";
import { teamPractices } from "@/lib/app/read";
import { library } from "@/lib/skills/library";
import { MonthPicker } from "./month-picker";

export const dynamic = "force-dynamic";

// The team progress report (decision 0030). Each month's report is computed from the coaches who
// finished scoring it; a coach sees a month's report once they've scored it themselves.
export default async function ProgressPage({
  searchParams,
}: {
  searchParams: Promise<{
    month?: string;
    scored?: string;
    edit?: string;
    skill?: string;
  }>;
}) {
  const { coach, team } = await requireTeam("/progress");
  const { month, scored, edit, skill } = await searchParams;
  const state = await progressState(team, coach.id);

  if (state.kind === "none")
    return (
      <Empty
        title="Progress isn’t ready for your age group yet"
        body={`Team progress has level descriptions for U7 so far. ${team.ageGroup} is coming.`}
      />
    );
  if (state.kind === "missing")
    return (
      <Empty
        title="Progress needs its database update"
        body="Ask Brett to run the team progress migration."
      />
    );
  if (!state.current)
    return (
      <Empty
        title="Your first progress scoring opens after this month’s first practice"
        body="Once a month every coach rates each of the 15 skill groups from 1 to 5. About two minutes. The report shows where the team is and how it’s moving."
      />
    );

  const round = state.rounds.find((r) => r.month === month) ?? state.current;
  const isCurrent = round.id === state.current.id;
  const canSee = visible(state.scores, round.id, coach.id);
  const report = canSee
    ? reportFor(state.rounds, state.scores, round.id)
    : null;
  // "Opened the report", for Admin → Analytics (decision 0030, part E). Once per coach per month.
  // Not on the page you land on right after finishing (?scored=1): that's a finish, not a return visit.
  if (canSee && !scored) await (await getProgressStore()).recordView(round.id);
  // Season goals (decision 0030, part C): on the latest report, with pace and ice time.
  const app = await getAppStore();
  const [goals, planned, drills, checkins] = await Promise.all([
    (await getProgressStore()).goals(team.id).catch(() => []),
    teamPractices(team.id).catch(() => []),
    app.libraryDrills().catch(() => []),
    app.teamCheckins(team.id).catch(() => []),
  ]);
  // Ice time counts what ran: blocks the coaches marked skipped count as zero.
  const practices = asRun(planned, checkins);
  const today = new Date().toLocaleDateString("en-CA", {
    timeZone: "America/Vancouver",
  });
  const gv = goals.length
    ? goalsView(
        goals,
        state.rounds,
        state.scores,
        coach.id,
        practices,
        new Map(drills.map((d) => [d.id, d])),
        today,
      )
    : null;
  const goalOf = new Map(
    (gv?.goals ?? []).map((g) => [g.goal.attribute as string, g]),
  );
  const groupCount = team.groups.filter((g) => !g.off).length || 3;
  const minutes = monthlyMinutes(
    planned,
    checkins,
    new Map(drills.map((d) => [d.id, d])),
    { groupCount },
  );
  const monthKey = round.month.slice(0, 7);
  const thisMonth = minutes.find((m) => m.month === monthKey) ?? null;
  const lastKey = (() => {
    const [y, m] = monthKey.split("-").map(Number);
    return new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 7);
  })();
  const lastMonth = minutes.find((m) => m.month === lastKey) ?? null;
  const nextPlan = [...practices]
    .filter((p) => p.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date))[0];
  const byRatings =
    report?.attributes.some((a) => a.method === "ratings") ?? false;
  const showGoals = canSee && isCurrent && Boolean(gv);
  const statusDone = isCurrent
    ? state.status.filter((s) => s.finished).length
    : 0;
  const scorers = Math.max(state.coaches.length, statusDone);
  const mineStarted = isCurrent && state.mine && !state.mine.finishedAt;
  // Head coach: a reminder for coaches who haven't finished this month (part B emails).
  const waiting =
    isCurrent && state.open
      ? state.coaches.filter(
          (c) =>
            c.userId !== coach.id &&
            !state.status.some((x) => x.userId === c.userId && x.finished),
        ).length
      : 0;
  const remind =
    state.isHead && waiting > 0 && !coach.local ? (
      <RemindButton
        roundId={round.id}
        waiting={waiting}
        sent={Boolean(round.remindAt)}
      />
    ) : null;

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5">
      {state.rounds.length > 0 && (
        <ProgressTop
          active="monthly"
          isHead={state.isHead}
          showGoals={canSee && (state.isHead || Boolean(gv))}
          month={round.id === state.current.id ? undefined : round.month}
        />
      )}
      {state.rounds.length > 1 && (
        <div className="w-full sm:max-w-xs [&>*]:w-full">
          <MonthPicker
            value={round.id}
            options={state.rounds
              .slice()
              .reverse()
              .map((r) => ({
                id: r.id,
                href:
                  r.id === state.current!.id
                    ? "/progress"
                    : `/progress?month=${r.month}`,
                label: monthName(r.month).slice(0, 3),
              }))}
          />
        </div>
      )}
      <h2 className="font-display text-[22px] font-bold leading-tight">
        {monthName(round.month)} - Progress Report
      </h2>

      {scored && canSee && (
        <p className="rounded-[10px] bg-surface-200 px-4 py-3 text-sm">
          <b>Thanks, that’s your {monthName(round.month)} scoring in.</b> The
          report updates as other coaches finish theirs.
        </p>
      )}

      {!canSee ? (
        <section className="flex flex-col gap-3 rounded-[14px] border border-border-100 p-5">
          <h2 className="font-display text-lg font-bold">
            {isCurrent && state.open
              ? "Score the team to see this report"
              : `You didn’t score ${monthName(round.month)}`}
          </h2>
          <p className="text-sm text-ink-200">
            {isCurrent && state.open
              ? "Each coach scores on their own first, so your answers are yours. About two minutes: rate each skill group from 1 to 5."
              : "Reports show to the coaches who scored that month."}
          </p>
          {isCurrent && (
            <p className="font-mono text-xs text-ink-200">
              {statusDone} of {scorers} {scorers === 1 ? "coach" : "coaches"}{" "}
              done
            </p>
          )}
          {isCurrent && state.open && state.scoring && (
            <LinkButton size="lg" href="/progress/score" className="self-start">
              {mineStarted
                ? "Finish scoring"
                : `Score ${monthName(round.month)}`}
            </LinkButton>
          )}
          {isCurrent && state.open && !state.scoring && (
            <p className="text-sm">
              Your head coach has progress scoring turned off for you on this
              team.
            </p>
          )}
          {remind}
        </section>
      ) : (
        report && (
          <>
            <p className="text-sm text-ink-200">
              {`Scored by ${list(report.coaches.map((c) => (c.userId === coach.id ? "you" : c.name)))}`}
              {isCurrent &&
                scorers > report.coaches.length &&
                ` · ${scorers - report.coaches.length} still to score`}
              {byRatings
                ? ` · ${report.attributes.reduce((n, a) => n + (a.groups?.length ?? 0), 0)} skill groups rated 1 to 5`
                : ` · ${round.skaters} skaters`}
              {` · levels 1 to 5 for ${team.ageGroup}`}
            </p>
            {remind}
            <h2 className="sr-only">All seven skills</h2>
            <MarksLegend goals={showGoals} levels />
            <div>
              <ScaleHeader />
              <ul className="flex flex-col">
                {report.attributes.map((a) => (
                  <Row
                    key={a.attribute}
                    a={a}
                    youId={coach.id}
                    g={showGoals ? (goalOf.get(a.attribute) ?? null) : null}
                    nextPlan={
                      nextPlan
                        ? {
                            id: nextPlan.id,
                            day: new Date(
                              `${nextPlan.date}T12:00:00`,
                            ).toLocaleDateString("en-CA", { weekday: "long" }),
                          }
                        : null
                    }
                  />
                ))}
              </ul>
            </div>
            <p className="text-xs text-ink-200">
              {byRatings
                ? "A skill’s score is the team’s average rating, 1 to 5: the average of its skill groups. Each bar counts how many skill groups sit at each level, and the blue dot marks the average."
                : "Score is the team’s average level. Each bar counts how many skaters are at each level, averaged across coaches, and the blue dot marks the average."}
              {byRatings &&
              state.rounds.length > 1 &&
              report.attributes.every((a) => a.change == null)
                ? " Change shows from the next month: this is the first one scored by skill group."
                : ""}
            </p>
            <Worked
              month={round.month}
              now={thisMonth}
              last={lastMonth}
              behind={
                new Set(
                  FOCUS_ATTRIBUTES.filter((a) => {
                    const st = goalOf.get(a)?.status;
                    return st === "behind" || st === "short";
                  }),
                )
              }
            />
          </>
        )
      )}
      {edit === "1" && (
        <GoalsEditor
          team={team}
          state={state}
          coachId={coach.id}
          skill={skill}
        />
      )}
    </div>
  );
}

function Row({
  a,
  youId,
  g,
  nextPlan,
}: {
  a: AttributeReport;
  youId: string;
  g: GoalView | null;
  nextPlan: { id: string; day: string } | null;
}) {
  const rated = a.method === "ratings";
  const counts = rated ? ratingCounts(a.groups ?? []) : a.spread;
  const n = sum(counts);
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_72px] gap-x-4 gap-y-2 border-t border-border-100 py-4 sm:grid-cols-[150px_minmax(0,1fr)_72px] sm:items-start">
      <span className="font-display text-base font-bold sm:row-span-3 sm:pt-0.5">
        {a.attribute}
      </span>
      <span className="order-3 col-span-2 flex min-w-0 flex-col gap-2 sm:order-none sm:col-span-1 sm:row-span-3">
        {n > 0 ? (
          <>
            <ProgressScale
              counts={counts}
              score={a.score}
              goal={g ? { target: g.target, expected: g.expected } : null}
              noun={rated ? "Skill groups" : "Skaters"}
            />
            {g && (
              <span className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 text-[13px]">
                <span
                  className={
                    g.status === "behind" || g.status === "short"
                      ? "font-medium text-warn-text"
                      : g.status
                        ? "font-medium text-good-text"
                        : "font-medium text-ink-200"
                  }
                >
                  {g.status ? STATUS_SHORT[g.status] : "Not scored yet"}
                  {g.status &&
                  g.status !== "reached" &&
                  a.score != null &&
                  g.target > a.score
                    ? ` · ${(g.target - a.score).toFixed(1)} to go`
                    : ""}
                </span>
                <span className="font-mono text-ink-200">
                  Goal {g.target.toFixed(1)}
                </span>
              </span>
            )}
            {g?.status === "behind" && nextPlan && (
              <Link
                href={`/plans/${nextPlan.id}`}
                className="inline-flex min-h-11 items-center self-start text-[13px] font-medium text-rink-100"
              >
                See {nextPlan.day}’s plan
              </Link>
            )}
            {rated && a.groups && a.groups.length > 0 && (
              <span className="flex flex-wrap gap-x-3.5 text-[13px] text-ink-200">
                {a.groups.map((x) => (
                  <span key={x.id}>
                    {x.name}{" "}
                    <b className="font-mono font-medium text-ink-100">
                      {x.score?.toFixed(1) ?? "–"}
                    </b>
                  </span>
                ))}
              </span>
            )}
          </>
        ) : (
          <span className="text-sm text-ink-200">Not scored</span>
        )}
        {a.coaches.length > 1 && (
          <span className="block font-mono text-xs text-ink-200">
            {a.coaches
              .map(
                (c) =>
                  `${c.userId === youId ? "You" : c.name} ${c.average?.toFixed(1) ?? "–"}`,
              )
              .join(" · ")}
            {a.gap != null && a.gap >= GAP_FLAG && (
              <span className="ml-2 font-body font-medium text-warn-text">
                Coaches see this differently. Worth a word.
              </span>
            )}
          </span>
        )}
      </span>
      <span className="text-right sm:row-span-3">
        <b className="block font-mono text-2xl font-medium leading-tight">
          {a.score?.toFixed(1) ?? "–"}
        </b>
        {a.change != null && (
          <span
            className={`font-mono text-xs ${a.change > 0 ? "text-good-text" : a.change < 0 ? "text-warn-text" : "text-ink-200"}`}
          >
            {a.change > 0
              ? `+${a.change.toFixed(1)}`
              : a.change < 0
                ? a.change.toFixed(1)
                : "same"}
          </span>
        )}
      </span>
    </li>
  );
}

// Short status words for the report row, with the distance to the goal after them ("Behind · 1.1 to go").
const STATUS_SHORT: Record<Status, string> = {
  "on-pace": "On pace",
  ahead: "Ahead",
  behind: "Behind",
  reached: "Goal reached",
  short: "Short of goal",
};

/** "you", "you and Alex", "you, Alex and Kara". */
const list = (xs: string[]) =>
  xs.length < 2
    ? (xs[0] ?? "")
    : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`;

type Minutes = ReturnType<typeof monthlyMinutes>[number] | null;

function shortMonth(key: string): string {
  return new Date(`${key}-01T12:00:00Z`).toLocaleString("en-CA", {
    month: "short",
    timeZone: "UTC",
  });
}

function Worked({
  month,
  now,
  last,
  behind,
}: {
  month: string;
  now: Minutes;
  last: Minutes;
  behind: Set<string>;
}) {
  const max = Math.max(1, ...FOCUS_ATTRIBUTES.map((a) => now?.bySkill[a] ?? 0));
  const skipped = now?.practices.reduce((n, p) => n + p.skipped.length, 0) ?? 0;
  const key = month.slice(0, 7);
  const lastName = last ? shortMonth(last.month) : "";
  return (
    <section
      aria-labelledby="worked"
      className="flex flex-col gap-3 border-t border-border-100 pt-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2
            id="worked"
            className="font-display text-[22px] font-bold leading-tight"
          >
            What practices worked on
          </h2>
          {now && now.drillMinutes > 0 && (
            <p className="mt-0.5 text-[13px] text-ink-200">
              {monthName(month)} · {now.practiceCount}{" "}
              {now.practiceCount === 1 ? "practice" : "practices"} · drill
              minutes for each skill group, not practice time
            </p>
          )}
        </div>
        {now && now.drillMinutes > 0 && (
          <LinkButton
            href={`/progress/practices?month=${key}`}
            kind="secondary"
          >
            See the drills →
          </LinkButton>
        )}
      </div>
      {!now || now.drillMinutes === 0 ? (
        <p className="text-sm text-ink-200">
          No drills counted in {monthName(month)} yet. Practices count once
          they’re over.
        </p>
      ) : (
        <>
          <ul className="flex flex-col">
            {FOCUS_ATTRIBUTES.map((a) => {
              const m = now.bySkill[a];
              const diff = last ? m - last.bySkill[a] : null;
              const groups = library.topics
                .filter((t) => t.area === a)
                .map((t) => ({
                  id: t.id,
                  name: t.name,
                  minutes: now.byGroup[t.id] ?? 0,
                }))
                .filter((g) => g.minutes > 0)
                .sort((x, y) => y.minutes - x.minutes);
              const warn = behind.has(a);
              return (
                <li
                  key={a}
                  className="grid grid-cols-[minmax(0,1fr)_96px] gap-x-4 gap-y-2 border-t border-border-100 py-3.5 sm:grid-cols-[150px_minmax(0,1fr)_110px] sm:items-start"
                >
                  <Link
                    href={`/progress/practices?month=${key}&skill=${encodeURIComponent(a)}`}
                    className="inline-flex min-h-11 items-start font-display text-base font-bold sm:min-h-0"
                  >
                    {a}
                    <span
                      aria-hidden="true"
                      className="ml-1.5 text-lg font-medium leading-none text-rink-100"
                    >
                      ›
                    </span>
                  </Link>
                  <span className="text-right sm:order-3">
                    <b className="block font-mono text-xl font-medium">
                      {m}
                      <span className="font-body text-xs font-normal text-ink-200">
                        {" "}
                        min
                      </span>
                    </b>
                    {diff != null && (
                      <span
                        className={`block font-mono text-xs ${diff < 0 ? "text-warn-text" : "text-ink-200"}`}
                      >
                        {diff === 0
                          ? `same as ${lastName}`
                          : `${diff > 0 ? "+" : "−"}${Math.abs(diff)} min vs ${lastName}`}
                      </span>
                    )}
                  </span>
                  <span className="order-3 col-span-2 flex min-w-0 flex-col gap-2 sm:order-2 sm:col-span-1 sm:pt-1.5">
                    <MinutesBar
                      minutes={m}
                      max={max}
                      warn={warn}
                      label={`${a}: ${m} drill minutes`}
                    />
                    {groups.length > 0 && (
                      <span className="text-[13px] leading-snug text-ink-200">
                        {groups
                          .map((g) => `${g.name} ${g.minutes}`)
                          .join(" · ")}
                      </span>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="text-xs leading-relaxed text-ink-200">
            These are drill minutes, not practice time. A drill counts toward
            every skill it works on, so skill minutes add up to more than the
            time on the ice, and drills you skipped at check-in are left out.
            {skipped > 0 &&
              ` ${skipped} skipped ${skipped === 1 ? "drill is" : "drills are"} not counted.`}{" "}
            Tap a skill to see only its drills, practice by practice.
          </p>
        </>
      )}
    </section>
  );
}

function Empty({ title, body }: { title: string; body: string }) {
  return (
    <div className="mx-auto flex max-w-md flex-col gap-3 pt-10 text-center">
      <h1 className="font-display text-2xl font-bold">{title}</h1>
      <p className="text-sm text-ink-200">{body}</p>
    </div>
  );
}
