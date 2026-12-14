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
import { MinutesBar } from '@/components/progress/minutes-bar';
import { SKILL_DOT } from '@/components/progress/skill-colours';

export const dynamic = 'force-dynamic';

const time = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
};
const dayOf = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString('en-CA', { weekday: 'short', month: 'short', day: 'numeric' }).replace(',', '');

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

  // The drills behind each skill group: minutes of each drill, summed over the month.
  const drillsOf = new Map<string, Map<string, number>>();
  for (const p of m?.practices ?? []) for (const d of p.drills) for (const g of d.groups) { const per = drillsOf.get(g) ?? new Map<string, number>(); per.set(d.drillId, (per.get(d.drillId) ?? 0) + d.minutes); drillsOf.set(g, per); }
  const rollup = FOCUS_ATTRIBUTES.map((a) => ({
    attribute: a,
    total: m?.bySkill[a] ?? 0,
    groups: library.topics
      .filter((t) => t.area === a)
      .map((t) => ({ id: t.id, name: t.name, minutes: m?.byGroup[t.id] ?? 0, drills: [...(drillsOf.get(t.id) ?? [])].map(([id, minutes]) => ({ id, name: byId.get(id)?.funName ?? 'A drill', minutes, multi: (m?.practices ?? []).some((p) => p.drills.some((d) => d.drillId === id && d.groups.length > 1)) })).sort((x, y) => y.minutes - x.minutes) }))
      .sort((x, y) => y.minutes - x.minutes),
  }));
  const maxGroup = Math.max(1, ...rollup.flatMap((r) => r.groups.map((g) => g.minutes)));
  const maxPractice = Math.max(1, ...(m?.practices ?? []).map((p) => FOCUS_ATTRIBUTES.reduce((n, a) => n + p.bySkill[a], 0)));
  const skillMinutes = skill ? (m?.bySkill[skill] ?? 0) : 0;
  const practicesWith = skill ? (m?.practices ?? []).filter((p) => p.bySkill[skill] > 0).length : 0;
  const skillList = skill ? rollup.filter((r) => r.attribute === skill) : rollup;

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-8">
      <div className="flex flex-col gap-3">
        <Link href={back} className="inline-flex min-h-11 items-center text-sm text-rink-100">
          ← {name} progress report
        </Link>
        <h1 className="font-display text-[28px] font-bold leading-tight">{name} practices</h1>
        {m && skill ? (
          <p className="text-[13px] text-ink-200">
            {practicesWith} of {m.practiceCount} {m.practiceCount === 1 ? 'practice' : 'practices'} worked on {skill} in {name}, {skillMinutes} minutes in all.
          </p>
        ) : m ? (
          <p className="text-[13px] text-ink-200">
            {m.practiceCount} {m.practiceCount === 1 ? 'practice' : 'practices'} · {m.drillMinutes} drill minutes. These are the minutes of the drills you ran, not practice time: a drill that works on two skills counts for both, and a drill you skipped at check-in is left out. Each colour is a skill, always in the same order.
          </p>
        ) : (
          <p className="text-sm text-ink-200">No practices counted in {name} yet. A practice counts once it’s over and has a drill that wasn’t skipped.</p>
        )}
        {skill && (
          <div className="flex flex-wrap items-center gap-2">
            <Chip clearHref={here}>{skill}</Chip>
            <Link href={here} className="inline-flex min-h-11 items-center text-sm text-rink-100">
              Show all skills
            </Link>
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
          <section aria-labelledby="by-practice" className="flex flex-col gap-3">
            <div>
              <h2 id="by-practice" className="font-display text-xl font-bold">
                {skill ? `${skill}, practice by practice` : 'Drills, practice by practice'}
              </h2>
              <p className="text-[13px] text-ink-200">{skill ? `Other skills are greyed so you can see where ${skill} fell.` : 'One block per skill, drawn by its minutes. Hover a block to see its drills.'}</p>
            </div>
            {!skill && (
            <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-[13px]" aria-label="Skill colours">
              {FOCUS_ATTRIBUTES.map((a) => (
                <li key={a} className={`inline-flex items-center gap-1.5 ${skill && skill !== a ? 'text-ink-200' : ''}`}>
                  <span aria-hidden="true" className={`size-3 rounded-sm ${skill && skill !== a ? 'bg-surface-300' : SKILL_DOT[a]}`} /> {a}
                </li>
              ))}
            </ul>
            )}
            <ul className="flex flex-col">
              {m.practices.map((p) => {
                const skills = FOCUS_ATTRIBUTES.filter((a) => p.bySkill[a] > 0).length;
                const titles: Partial<Record<Attribute, string>> = {};
                for (const a of FOCUS_ATTRIBUTES) {
                  const ds = p.drills.filter((d) => d.skills.includes(a)).map((d) => `${byId.get(d.drillId)?.funName ?? 'A drill'} ${d.minutes}`);
                  if (ds.length) titles[a] = `${a}: ${ds.join(', ')}`;
                }
                return (
                  <li key={p.practiceId} className="flex flex-col gap-2 border-t border-border-100 py-4">
                    <span className="flex flex-wrap items-baseline justify-between gap-x-3">
                      <b className="font-display text-base font-bold">{dayOf(p.date)}</b>
                      <span className="flex items-baseline gap-2 text-[13px] text-ink-200">
                        <span className="font-mono">
                          {skill ? (p.bySkill[skill] > 0 ? `${p.bySkill[skill]} min ${skill.toLowerCase()}` : `No ${skill.toLowerCase()}`) : `${p.drillMinutes} min · ${skills} ${skills === 1 ? 'skill' : 'skills'}`}
                        </span>
                        <Link href={`/plans/${p.practiceId}`} className="inline-flex min-h-11 items-center text-sm text-rink-100">
                          Open plan ›
                        </Link>
                      </span>
                    </span>
                    <StackedMinutes bySkill={p.bySkill} only={skill} max={maxPractice} titles={titles} />
                    {p.skipped.length > 0 && (
                      <span className="flex items-start gap-2 text-[13px] text-warn-text">
                        <span aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 rounded-[3px] border border-dashed border-warn-text" />
                        <span>Skipped at check-in, not counted: {p.skipped.map((x) => `${byId.get(x.drillId)?.funName ?? 'A drill'} (${x.minutes} min)`).join(', ')}</span>
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>

          <section aria-labelledby="by-group" className="flex flex-col gap-3">
            <div>
              <h2 id="by-group" className="font-display text-xl font-bold">
                {skill ? `${skill} skill groups` : 'How the time adds up by skill group'}
              </h2>
              <p className="text-[13px] text-ink-200">A group’s minutes are the minutes of every drill that works on it.</p>
            </div>
            <div className="flex flex-col gap-5">
              {skillList.map((r) => (
                <div key={r.attribute} className="flex flex-col">
                  <h3 className="flex items-center gap-2 border-b border-border-100 pb-1.5 font-display text-base font-bold">
                    <span aria-hidden="true" className={`size-3 rounded-sm ${SKILL_DOT[r.attribute]}`} />
                    <Link href={`${here}&skill=${encodeURIComponent(r.attribute)}`} className="inline-flex min-h-8 items-center">
                      {r.attribute}
                    </Link>
                  </h3>
                  <ul className="flex flex-col">
                    {r.groups.map((g) => (
                      <li key={g.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1.5 border-b border-border-100 py-3 last:border-b-0 sm:grid-cols-[200px_minmax(0,1fr)_auto]">
                        <span className="text-[15px]">{g.name}</span>
                        <span className="order-3 col-span-2 flex min-w-0 flex-col gap-2 sm:order-none sm:col-span-1">
                          <MinutesBar minutes={g.minutes} max={maxGroup} fill={SKILL_DOT[r.attribute]} label={`${g.name}: ${g.minutes} minutes`} />
                          {g.minutes === 0 ? (
                            <span className="text-[13px] text-warn-text">No drills worked on this in {name}</span>
                          ) : (
                            <span className="flex flex-wrap gap-1.5">
                              {g.drills.map((d) => (
                                <span key={d.id} className="inline-flex items-center gap-1.5 rounded-full bg-surface-200 px-2.5 py-0.5 text-[13px]">
                                  {d.name} <span className="font-mono">{d.minutes}</span>
                                  {d.multi && <span aria-label="also counts toward another skill group">*</span>}
                                </span>
                              ))}
                            </span>
                          )}
                        </span>
                        <span className="text-right font-mono text-xl sm:self-start">
                          {g.minutes} <span className="font-body text-[13px] text-ink-200">min</span>
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
            <p className="text-xs text-ink-200">* Counts toward more than one skill group, so group minutes add up to more than drill minutes.</p>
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
