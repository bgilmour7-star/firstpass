import type { Metadata } from 'next';
import { addMinutes, clock, practiceFocus, todayUnits, withStationDrills } from '@/lib/plans/schema';
import { PlanView } from '@/components/plan-view';
import { Mark } from '@/components/app-shell';
import { PlanLinkTracker, PlanStartLink } from '@/components/plan-link';
import { describeShared, loadShared } from './shared';

export const dynamic = 'force-dynamic';

// The link carries a preview (title, line and card) for the team chat it is pasted into; the page itself stays
// out of search.
export async function generateMetadata({ params }: { params: Promise<{ token: string }> }): Promise<Metadata> {
  const d = await describeShared((await params).token);
  const base: Metadata = { robots: { index: false, follow: false }, referrer: 'no-referrer' };
  if (!d) return { ...base, title: 'Practice plan' };
  const title = `${d.team} · ${d.day}`;
  const description = `${d.time} · ${d.what}. The full plan with diagrams, open on your phone.`;
  return { ...base, title, description, openGraph: { title, description, type: 'website', siteName: 'Firstpass' }, twitter: { card: 'summary_large_image', title, description } };
}

// The shared plan: no sign-in, team-level only, no coach or child names. It is what a head coach sends to the
// team chat, so it carries the printout's detail (steps, cues, gear, diagrams) for a co-coach as well as the
// day and time a parent needs.
export default async function SharedPlan({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const shared = await loadShared(token);
  if (!shared) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-2 px-4">
        <h1 className="text-2xl font-bold">This link has ended</h1>
        <p className="text-sm text-ink-200">Practice links stop working after 30 days or when the coach turns them off. Ask your coach for the latest one.</p>
      </main>
    );
  }
  const { team, groups, practice, drills } = shared;
  const byId = new Map(drills.map((d) => [d.id, d]));
  // Without the team's groups (an older link function), assume the usual three.
  const units = todayUnits({ groups: groups ?? [{ group: 'Sharks', skaters: 1 }, { group: 'Bears', skaters: 1 }, { group: 'Eagles', skaters: 1 }] }, practice.attendance);
  const focus = practiceFocus(practice.blocks, byId, units.length).filter((f) => f.level === 2).map((f) => f.attribute.toLowerCase());
  const date = new Date(practice.date + 'T12:00:00').toLocaleDateString('en-CA', { weekday: 'long', month: 'long', day: 'numeric' });
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-5 px-4 py-8">
      <PlanLinkTracker />
      <div className="flex items-center gap-2 font-display text-lg font-bold">
        <Mark /> Firstpass
      </div>
      <div className="flex flex-col gap-1">
        <h1 className="text-[28px] font-extrabold leading-8">{team}</h1>
        <p className="text-ink-200">
          {date} · {clock(practice.startTime)}–{clock(addMinutes(practice.startTime, practice.minutes))} · {practice.ice === 'half' ? 'Half ice' : 'Full ice'}
        </p>
        {focus.length > 0 && <p className="text-[15px]">Today the kids work mostly on {focus.join(' and ')}.</p>}
        <p className="text-sm text-ink-200">{units.map((u) => u.label).join(' · ')}</p>
      </div>
      <PlanView blocks={withStationDrills(practice.blocks, byId)} startTime={practice.startTime} units={units} drills={byId} mode="link" />
      <section className="flex flex-col gap-2 rounded-xl border border-border-100 bg-surface-200 p-4">
        <h2 className="font-display text-lg font-bold">Coaching a team too?</h2>
        <p className="text-[15px] text-ink-200">Firstpass builds a practice like this one for your kids and your ice. Your first team is free.</p>
        <PlanStartLink className="inline-flex min-h-11 items-center self-start rounded-full bg-rink-100 px-5 text-[15px] font-semibold text-surface-100 hover:bg-rink-200">Plan your first practice</PlanStartLink>
      </section>
      <p className="text-xs text-ink-200">Shared by your coach. This link stops working after 30 days.</p>
    </main>
  );
}
