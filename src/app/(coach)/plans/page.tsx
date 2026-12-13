import Link from 'next/link';
import { requireTeam } from '@/lib/auth';
import { planIfDue } from '@/lib/plans/plan-next';
import { skippedRefs } from '@/lib/home/skips';
import { getAppStore } from '@/lib/app/store';
import { clock, drillIds, newDrillIds, todayUnits, totalMinutes } from '@/lib/plans/schema';
import { syncCalendar } from '@/lib/calendar/sync';
import { activityLine, initials } from '@/lib/plans/activity';
import { practiceOver } from '@/lib/plans/checkin';
import type { IceTime } from '@/lib/app/store';
import { ignoreIceTime, planIceTime } from './actions';
import { AddPractice } from './add-practice';
import { PRACTICE_TYPE_LABEL, typeFor } from '@/lib/plans/practice-type';
import { DATE_WHY, nextPracticeDate } from '@/lib/plans/next-date';
import { buttonClass } from '@/components/ui/button-style';

export const dynamic = 'force-dynamic';

const day = (iso: string) => new Date(iso + 'T12:00:00').toLocaleDateString('en-CA', { weekday: 'short', month: 'short', day: 'numeric' });

export default async function Plans({ searchParams }: { searchParams: Promise<{ hidden?: string; all?: string }> }) {
  const { coach, team } = await requireTeam('/plans');
  const { hidden, all } = await searchParams;
  const limit = all ? 200 : 10;
  const store = await getAppStore();
  // Read the team's calendar first (at most once an hour), so moved ice times move their plans. The
  // practices are read straight from the store after it: the cached teamPractices may predate the sync.
  const sync = await syncCalendar(store, team.id).catch(() => ({ status: 'error' as const, error: 'Couldn’t read your calendar just now.' }));
  // Every practice arrives planned: the day before an ice time, whoever opens the app first plans it (decision 0046).
  // After the sync, so a cancelled or moved ice time isn't planned from stale data.
  await planIfDue(store, team, coach);
  const [plans, drills, ice, activity] = await Promise.all([store.listPractices(team.id), store.libraryDrills(), store.iceTimes(team.id), store.teamActivity(team.id, coach.id).catch(() => ({}) as Awaited<ReturnType<typeof store.teamActivity>>)]);
  const [checkins, coachCount, skippedIds] = await Promise.all([store.teamCheckins(team.id).catch(() => []), store.coachCount(team.id).catch(() => 1), store.promptSkips(coach.id).catch(() => [] as string[])]);
  const skips = skippedRefs(skippedIds, 'checkin');
  const names = new Map(drills.map((d) => [d.id, d.funName]));
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Vancouver' });
  const upcoming = plans.filter((p) => p.date >= today).reverse();
  const past = plans.filter((p) => p.date < today);
  const planIds = new Set(plans.map((p) => p.id));
  // The Add a practice box is prefilled with a guess; ice times from the calendar have their own Plan it.
  const guess = nextPracticeDate(plans, [], today) as { date: string; startTime: string; why: 'week' | 'sat' };
  const iceFor = new Map(ice.filter((x) => x.practiceId).map((x) => [x.practiceId!, x]));
  // Ice times still to plan: practices, then games and the rest further down; hidden ones on request.
  const toPlan = ice.filter((x) => x.date >= today && !x.cancelled && !(x.practiceId && planIds.has(x.practiceId)) && x.kind !== 'other');
  const shown = toPlan.filter((x) => (hidden ? x.ignored : !x.ignored));
  const hiddenCount = toPlan.filter((x) => x.ignored).length;
  type Coming = { kind: 'plan'; at: string; p: (typeof plans)[number] } | { kind: 'ice'; at: string; x: IceTime };
  const coming: Coming[] = (
    hidden
      ? shown.map((x): Coming => ({ kind: 'ice', at: `${x.date} ${x.startTime}`, x }))
      : [...upcoming.map((p): Coming => ({ kind: 'plan', at: `${p.date} ${p.startTime}`, p })), ...shown.map((x): Coming => ({ kind: 'ice', at: `${x.date} ${x.startTime}`, x }))]
  ).sort((a, b) => a.at.localeCompare(b.at));

  const row = (p: (typeof plans)[number]) => {
    const fresh = newDrillIds(p, plans);
    const ids = [...new Set(p.blocks.flatMap(drillIds))];
    const overrun = totalMinutes(p.blocks, todayUnits(team, p.attendance).length) - p.minutes;
    const it = iceFor.get(p.id);
    const empty = p.blocks.filter((b) => b.kind !== 'activity' && !b.drillId).length;
    const act = activityLine(activity[p.id], coach.id);
    // After the ice time: invite a check-in until you've done yours, then show how many coaches have.
    const over = practiceOver(p);
    const here = checkins.filter((c) => c.practiceId === p.id);
    // Only recent practices ask: a check-in from weeks ago is guesswork.
    const mineDone = here.some((c) => c.userId === coach.id);
    // A skip is final: no "Check in" badge, just a quiet note on the card (the plan itself offers it again).
    const skipped = over && !mineDone && skips.has(p.id);
    const needsMine = over && (Date.parse(today) - Date.parse(p.date)) / 864e5 <= 14 && !mineDone && !skipped;
    return (
      <li key={p.id}>
        <Link href={needsMine ? `/plans/${p.id}/check-in` : `/plans/${p.id}`} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 border-t border-border-100 px-1 py-4 sm:grid-cols-[112px_92px_minmax(0,1fr)_auto] hover:bg-surface-200">
          <span className="flex flex-col">
            <b className="font-display text-[17px] font-bold">{day(p.date)}</b>
            <span className="whitespace-nowrap font-mono text-xs text-ink-200">{clock(p.startTime)} · {p.minutes} min</span>
          </span>
          <span className="inline-flex h-6 items-center justify-self-end whitespace-nowrap sm:justify-self-start rounded-full border border-border-100 bg-surface-200 px-2.5 text-xs font-semibold">{PRACTICE_TYPE_LABEL[p.type]}</span>
          <span className="col-span-2 min-w-0 truncate text-sm text-ink-200 sm:col-span-1">
            {ids.length ? ids.map((i) => names.get(i) ?? 'Drill not live').join(' · ') : 'No drills yet'}
            {empty > 0 && <b className="font-semibold text-ink-100"> · {empty} empty block{empty === 1 ? '' : 's'}</b>}
          </span>
          <span className="col-span-2 flex min-w-0 flex-col gap-1.5 sm:col-span-1 sm:items-end">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1 sm:justify-end">
            {fresh.size > 0 && <span className="rounded-full border border-whistle-100 px-2 py-0.5 text-xs font-semibold text-whistle-100">{fresh.size} new</span>}
            {it?.cancelled && p.date >= today && <span className="text-xs font-semibold text-flag-100">Cancelled in the calendar</span>}
            {it?.movedFrom && !it.cancelled && <span className="text-xs font-semibold text-whistle-100">Moved from {it.movedFrom}</span>}
            {overrun > 0 && !over && <span className="text-xs font-semibold text-flag-100">{overrun} min over</span>}
            {needsMine && <span className="rounded-full bg-rink-100 px-2.5 py-0.5 text-xs font-semibold text-surface-100">Check in</span>}
            {skipped && <span className="text-xs text-ink-200">Check-in skipped</span>}
            {over && !needsMine && here.length > 0 && (
              <span className="text-xs text-ink-200">
                Checked in {here.length} of {Math.max(coachCount, here.length)}
              </span>
            )}
            {/* Done comes from the check-in; there's no status to set by hand (decision 0023). */}
            {p.status === 'done' && <span className="rounded-full border border-border-100 px-2 py-0.5 text-xs font-semibold text-ink-200">Done</span>}
          </span>
          {act && (
            <span className="flex min-w-0 items-center gap-2 text-xs text-ink-200">
              {act.unseen && <span className="h-2 w-2 flex-none rounded-full bg-whistle-100" title="Changed since you last looked" />}
              <span className={`min-w-0 sm:text-right ${act.unseen ? 'text-ink-100' : ''}`}>
                {act.unseen && <span className="sr-only">Changed since you last looked: </span>}
                {act.text}
              </span>
              <span className="flex" aria-label={`Worked on by ${act.editors.map((e) => (e.you ? 'you' : e.label)).join(', ')}`}>
                {act.editors.map((e, i) => (
                  <span
                    key={e.label + i}
                    title={e.you ? 'You' : e.label}
                    className={`grid h-6 w-6 place-items-center rounded-full border-2 border-surface-100 text-[11px] font-semibold ${i ? '-ml-1.5' : ''} ${e.you ? 'bg-ink-100 text-surface-100' : 'bg-surface-300 text-ink-100'}`}
                  >
                    {initials(e.label)}
                  </span>
                ))}
              </span>
            </span>
          )}
          </span>
        </Link>
      </li>
    );
  };

  return (
    <div className="flex flex-col gap-10 lg:gap-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[30px] font-extrabold leading-9 lg:text-[40px] lg:leading-[1.1]">Plans</h1>
          <p className="mt-1 text-sm text-ink-200 lg:text-base">{plans.length ? 'A new plan starts as a copy of the one before it.' : 'Your first practice comes ready to run. Change anything you like.'}</p>
        </div>
        <AddPractice date={guess.date} startTime={guess.startTime} hint={`${DATE_WHY[guess.why].charAt(0).toUpperCase()}${DATE_WHY[guess.why].slice(1)}.`} copies={plans.length > 0} defaultType={typeFor(plans, guess.date)} />
      </div>

      {sync.status === 'error' && (
        <p className="text-sm text-flag-100">
          {sync.error}{' '}
          <Link href="/team" className="underline">
            Check the calendar link
          </Link>
        </p>
      )}
      {sync.status === 'none' && !ice.length && (
        <p className="rounded-md bg-surface-200 px-4 py-3 text-sm">
          Add your team&apos;s calendar link in{' '}
          <Link href="/team" className="font-medium text-rink-100 hover:underline">
            Team
          </Link>{' '}
          and your ice times show up here, ready to plan.
        </p>
      )}

      {/* One list in date and time order: planned practices and ice times still to plan, side by side. */}
      <section className="flex flex-col gap-4">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-2xl font-extrabold leading-8 lg:text-[28px]">{hidden ? 'Hidden ice times' : 'Coming up'}</h2>
          {(hiddenCount > 0 || hidden) && (
            <Link href={hidden ? '/plans' : '/plans?hidden=1'} className="text-sm text-rink-100 hover:underline">
              {hidden ? 'Back' : `${hiddenCount} hidden`}
            </Link>
          )}
        </div>
        {coming.length ? (
          <ul className="grid">{coming.slice(0, limit).map((c) => (c.kind === 'plan' ? row(c.p) : <IceRow key={c.x.id} x={c.x} />))}</ul>
        ) : (
          <p className="text-sm text-ink-200">{hidden ? 'Nothing hidden.' : 'Nothing coming up. Add a practice above.'}</p>
        )}
        {coming.length > limit && (
          <Link href={hidden ? '/plans?hidden=1&all=1' : '/plans?all=1'} className="w-fit text-sm text-rink-100 hover:underline">
            Show {coming.length - limit} more this season
          </Link>
        )}
      </section>
      {!hidden && past.length > 0 && (
        <section className="flex flex-col gap-4 border-t border-border-100 pt-8 lg:pt-10">
          <h2 className="text-2xl font-extrabold leading-8 lg:text-[28px]">Earlier</h2>
          <ul className="grid border-b border-border-100">{past.map(row)}</ul>
        </section>
      )}
    </div>
  );
}

function IceRow({ x }: { x: IceTime }) {
  const game = x.kind === 'game';
  const body = (
    <>
      <span className="flex flex-col">
        <b className="font-display text-[17px] font-bold">{day(x.date)}</b>
        <span className="whitespace-nowrap font-mono text-xs text-ink-200">
          {clock(x.startTime)} · {x.minutes} min
        </span>
      </span>
      <span aria-hidden="true" className="hidden sm:block" />
      <span className="col-span-2 flex min-w-0 flex-col text-sm sm:col-span-1">
        <span className="truncate">
          {game ? <b>Game</b> : x.title}
          {x.sharedWith && <span className="text-ink-200"> · {game ? x.sharedWith : `shared with ${x.sharedWith}`}</span>}
        </span>
        <span className="truncate text-xs text-ink-200">
          {x.rink}
          {x.movedFrom && <span className="font-semibold text-whistle-100"> · Moved from {x.movedFrom}</span>}
        </span>
      </span>
    </>
  );
  const grid = `grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 px-1 py-4 text-left sm:grid-cols-[112px_92px_minmax(0,1fr)_auto] ${game ? 'text-ink-200' : ''}`;
  // A hidden ice time can't be planned by a tap: it only offers to come back.
  if (x.ignored) {
    return (
      <li className={`border-t border-border-100 ${grid}`}>
        {body}
        <form action={ignoreIceTime.bind(null, x.id, false)} className="col-span-2 sm:col-span-1">
          <button type="submit" className={`${buttonClass({ kind: 'secondary', size: 'compact' })}`}>Show again</button>
        </form>
      </li>
    );
  }
  // The whole card plans it: date, time and length come from the calendar, and the plan opens (copied from the last one).
  return (
    <li className="border-t border-border-100">
      <form action={planIceTime.bind(null, x.id)}>
        <button type="submit" aria-label={`Plan ${day(x.date)} at ${clock(x.startTime)}`} className={`${grid} hover:bg-surface-200`}>
          {body}
          <span className="col-span-2 text-xs text-ink-200 sm:col-span-1 sm:text-right">Not planned yet · tap to plan</span>
        </button>
      </form>
    </li>
  );
}
