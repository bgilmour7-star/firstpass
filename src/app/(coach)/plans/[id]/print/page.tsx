import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireTeam } from '@/lib/auth';
import { getAppStore } from '@/lib/app/store';
import { addMinutes, clock, isAdapted, todayUnits, withStationDrills } from '@/lib/plans/schema';
import { RunSheet, practiceGear } from '@/components/run-sheet';
import { PrintButton } from './print-button';

const SITE = 'https://firstpass.coach';

export const dynamic = 'force-dynamic';

export default async function Printout({ params }: { params: Promise<{ id: string }> }) {
  const { team } = await requireTeam('/plans');
  const { id } = await params;
  const store = await getAppStore();
  const p = await store.getPractice(id);
  if (!p || p.teamId !== team.id) notFound();
  const drills = new Map((await store.libraryDrills()).map((d) => [d.id, d]));
  const units = todayUnits(team, p.attendance);
  const blocks = withStationDrills(p.blocks, drills);
  const gear = practiceGear(blocks, drills);
  const date = new Date(p.date + 'T12:00:00').toLocaleDateString('en-CA', { weekday: 'long', month: 'long', day: 'numeric' });
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-2">
      <div className="flex items-center gap-3 print:hidden">
        <Link href={`/plans/${p.id}`} className="text-sm text-ink-200 hover:text-ink-100">
          ← Back to the plan
        </Link>
        <span className="ml-auto" />
        <PrintButton />
      </div>
      <div className="flex items-start gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <header className="flex flex-wrap items-baseline justify-between gap-2 border-b-2 border-ink-100 pb-2">
            <h1 className="text-2xl font-extrabold">
              {team.name} · {date}
            </h1>
            <span className="font-mono text-sm">
              {clock(p.startTime)}–{clock(addMinutes(p.startTime, p.minutes))} · {p.ice === 'half' ? 'Half ice' : 'Full ice'}
            </span>
          </header>
          <div className="flex flex-wrap justify-between gap-x-4 text-[13px] text-ink-200">
            <span>
              {isAdapted(team, p.attendance) ? 'Today: ' : 'Groups: '}
              {units.map((u) => `${u.label} ${u.skaters}`).join(' · ')}
            </span>
            {gear.length > 0 && <span>Gear today: {gear.join(', ')}</span>}
          </div>
        </div>
        {/* Sheets get left up at the rink: say where they came from, with a scan to the site (decision 0068). */}
        <a href={`${SITE}/?from=printout`} className="flex shrink-0 items-center gap-1.5 text-ink-200 no-underline">
          <span className="text-right text-[10px] leading-tight">
            Planned with
            <br />
            <b className="text-ink-100">firstpass.coach</b>
          </span>
          {/* eslint-disable-next-line @next/next/no-img-element -- a fixed SVG, printed */}
          <img src="/qr-printout.svg" alt="QR code for firstpass.coach" width={52} height={52} className="size-[52px]" />
        </a>
      </div>
      <RunSheet blocks={blocks} startTime={p.startTime} units={units} drills={drills} />
    </div>
  );
}
