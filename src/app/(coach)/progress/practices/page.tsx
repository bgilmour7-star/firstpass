import Link from 'next/link';
import { redirect } from 'next/navigation';
import { requireTeam } from '@/lib/auth';
import { getAppStore } from '@/lib/app/store';
import { teamPractices } from '@/lib/app/read';
import { progressState } from '@/lib/progress/load';
import { monthName } from '@/lib/progress/report';
import { monthlyMinutes } from '@/lib/progress/drill-minutes';
import { FOCUS_ATTRIBUTES } from '@/lib/drills/schema';
import { library } from '@/lib/skills/library';
import type { Attribute } from '@/lib/progress/levels';
import { Chip } from '@/components/ui/chip';
import { LinkButton } from '@/components/ui/button';
import { StackedMinutes } from '@/components/progress/stacked-minutes';
import { StatusTag } from '@/components/progress/status-tag';
import { SKILL_DOT } from '@/components/progress/skill-colours';

export const dynamic = 'force-dynamic';

const time = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
};
const dayOf = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString('en-CA', { weekday: 'short', month: 'short', day: 'numeric' });

// The drills behind a month's drill minutes (decision 0076): each practice as a bar by skill, and the minutes by skill group.
// Reached from the Monthly and Season "What practices worked on" sections. `?skill=` looks at one skill.
export default async function PracticesPage({ searchParams }: { searchParams: Promise<{ month?: string; skill?: string }> }) {
  const { month: rawMonth, skill: rawSkill } = await searchParams;
  const { coach, team } = await requireTeam('/progress/practices');
  const state = await progressState(team, coach.id);
  if (state.kind !== 'ready') redirect('/progress');
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Vancouver' });
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(rawMonth ?? '') ? (rawMonth as string) : today.slice(0, 7);
  const skill = (FOCUS_ATTRIBUTES as readonly string[]).includes(rawSkill ?? '') ? (rawSkill as Attribute) : null;

  const app = await getAppStore();
  const [planned, drills, checkins] = await Promise.all([teamPractices(team.id).catch(() => []), app.libraryDrills().catch(() => []), app.teamCheckins(team.id).catch(() => [])]);
  const byId = new Map(drills.map((d) => [d.id, d]));
  const groupCount = team.groups.filter((g) => !g.off).length || 3;
  const m = monthlyMinutes(planned, checkins, byId, { groupCount }).find((x) => x.month === month) ?? null;
  const name = monthName(`${month}-01`);
  const back = state.current?.month.startsWith(month) ? '/progress' : `/progress?month=${month}-01`;
  const here = `/progress/practices?month=${month}`;
  const when = new Map(planned.map((p) => [p.id, p]));

  // Groups that several skills' drills share a drill with get a star: those minutes are counted in full for each.
  const multi = new Set<string>();
  for (const p of m?.practices ?? []) for (const d of p.drills) if (d.groups.length > 1) d.groups.forEach((g) => multi.add(g));
  const rollup = FOCUS_ATTRIBUTES.map((a) => ({
    attribute: a,
    total: m?.bySkill[a] ?? 0,
    groups: library.topics.filter((t) => t.area === a).map((t) => ({ id: t.id, name: t.name, minutes: m?.byGroup[t.id] ?? 0 })).filter((g) => g.minutes > 0).sort((x, y) => y.minutes - x.minutes),
  }));
  const skillMinutes = skill ? (m?.bySkill[skill] ?? 0) : 0;
  const skillList = skill ? rollup.filter((r) => r.attribute === skill) : rollup;

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="flex flex-col gap-3">
        <Link href={back} className="inline-flex min-h-11 items-center text-sm text-rink-100">
          ← {name} progress
        </Link>
        <h1 className="font-display text-[28px] font-bold leading-tight">Practices in {name}</h1>
        {m ? (
          <p className="text-sm text-ink-200">
            {m.practiceCount} {m.practiceCount === 1 ? 'practice' : 'practices'} · <span className="font-mono">{m.drillMinutes}</span> drill minutes. Drill minutes, not practice time: a drill counts in full for every skill group it works on.
          </p>
        ) : (
          <p className="text-sm text-ink-200">No practices counted in {name} yet. A practice counts once it’s over and has a drill that wasn’t skipped.</p>
        )}
        {skill && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[13px] text-ink-200">Showing</span>
            <Chip clearHref={here}>{skill}</Chip>
          </div>
        )}
      </div>

      {m && skill && skillMinutes === 0 && (
        <p className="rounded-[10px] border border-warn-text px-4 py-3 text-sm">
          <b className="font-semibold text-warn-text">No {skill} drills in {name}.</b> <span className="text-ink-200">Not one drill that counted worked on it.</span>
        </p>
      )}

      {m && (
        <>
          <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-[13px]" aria-label="Skill colours">
            {FOCUS_ATTRIBUTES.map((a) => (
              <li key={a} className={`inline-flex items-center gap-1.5 ${skill && skill !== a ? 'text-ink-200' : ''}`}>
                <span aria-hidden="true" className={`size-3 rounded-sm ${skill && skill !== a ? 'bg-surface-300' : SKILL_DOT[a]}`} /> {a}
              </li>
            ))}
          </ul>
          <ul className="flex flex-col gap-3">
            {m.practices.map((p) => {
              const plan = when.get(p.practiceId);
              return (
                <li key={p.practiceId} className="flex flex-col gap-2 rounded-[12px] border border-border-100 p-4">
                  <span className="flex flex-wrap items-baseline justify-between gap-x-3">
                    <b className="font-display text-base font-bold">
                      {dayOf(p.date)}
                      {plan && <span className="ml-2 font-body text-[13px] font-normal text-ink-200">{time(plan.startTime)}</span>}
                    </b>
                    <Link href={`/plans/${p.practiceId}`} className="inline-flex min-h-11 items-center text-sm text-rink-100">
                      Open plan ›
                    </Link>
                  </span>
                  <StackedMinutes bySkill={p.bySkill} only={skill} />
                  {skill && <span className="font-mono text-[13px] text-ink-200">{p.bySkill[skill]} {skill} minutes</span>}
                  {p.skipped.length > 0 && (
                    <span className="flex flex-wrap items-center gap-2 text-[13px] text-ink-200">
                      <StatusTag>Skipped at check-in</StatusTag>
                      {p.skipped.map((s) => `${byId.get(s.drillId)?.funName ?? 'A drill'} (${s.minutes} min)`).join(', ')}. Left out of the minutes.
                    </span>
                  )}
                </li>
              );
            })}
          </ul>

          <section aria-labelledby="by-group" className="flex flex-col gap-2 border-t border-border-100 pt-6">
            <h2 id="by-group" className="font-display text-lg font-bold">
              By skill group
            </h2>
            <ul className="flex flex-col">
              {skillList.map((r) => (
                <li key={r.attribute} className="flex flex-col gap-1 border-t border-border-100 py-3 first:border-t-0">
                  <span className="flex items-baseline justify-between gap-3">
                    <Link href={`${here}&skill=${encodeURIComponent(r.attribute)}`} className="inline-flex min-h-11 items-center gap-2 font-display text-base font-bold">
                      <span aria-hidden="true" className={`size-3 rounded-sm ${SKILL_DOT[r.attribute]}`} />
                      {r.attribute}
                    </Link>
                    <span className="font-mono text-sm">{r.total} min</span>
                  </span>
                  {r.groups.length === 0 ? (
                    <span className="text-[13px] text-ink-200">No drills this month.</span>
                  ) : (
                    r.groups.map((g) => (
                      <span key={g.id} className="flex justify-between gap-3 pl-5 text-[13px]">
                        <span>
                          {g.name}
                          {multi.has(g.id) && <span aria-label="includes drills that work on more than one skill group"> *</span>}
                        </span>
                        <span className="font-mono text-ink-200">{g.minutes} min</span>
                      </span>
                    ))
                  )}
                </li>
              ))}
            </ul>
            <p className="text-xs text-ink-200">* Includes drills that work on more than one skill group. They’re counted in full for each, so the groups add up to more than the drill minutes.</p>
          </section>
        </>
      )}
      {!m && (
        <LinkButton href="/plans" kind="secondary" className="self-start">
          Go to plans
        </LinkButton>
      )}
    </div>
  );
}
