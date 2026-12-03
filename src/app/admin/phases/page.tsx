import { requireAdmin } from '@/lib/auth';
import { AGE_GROUPS, type AgeGroup } from '@/lib/drills/schema';
import { library } from '@/lib/skills/library';
import { getThemeStore, live, working } from '@/lib/skills/themes-store';
import { Chip } from '@/components/ui/chip';
import { PhasesEditor, type SkillOption } from './editor';

export const dynamic = 'force-dynamic';

// Admin → Phases (decision 0061): the season as a playlist, per age group. Phases hold two or three themes; a
// theme is what a team works on for a few practices and teaches one topic. Edits are a draft until Publish.

const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString('en-CA', { timeZone: 'America/Vancouver', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : null);

export default async function PhasesPage({ searchParams }: { searchParams: Promise<{ age?: string }> }) {
  await requireAdmin('/admin/phases');
  const { age: q } = await searchParams;
  const age: AgeGroup = (AGE_GROUPS as readonly string[]).includes(q ?? '') ? (q as AgeGroup) : 'U7';
  const store = await getThemeStore();
  const [set, usage] = await Promise.all([store.get(age), store.usage(age)]);
  const topicOf = new Map(library.topics.map((t) => [t.id, t]));
  const skills: SkillOption[] = library.skills.map((s) => ({ id: s.id, name: s.name, topic: topicOf.get(s.topic)?.name ?? '', area: topicOf.get(s.topic)?.area ?? '' }));
  const seeded = !set.published && age === 'U7';
  const status = set.draft ? 'Unpublished edits' : set.published ? 'Published' : seeded ? 'Using the starting set. Not published yet' : 'Nothing yet';
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <div>
          <h1 className="text-2xl font-bold leading-8">Phases</h1>
          <p className="max-w-3xl text-sm text-ink-200">
            The season as a playlist. A phase is a block of the season with two or three themes, played in order. A theme is what a team works on for a few practices, and it teaches one or more skills from the skill library. A skill belongs to one theme.
            Edits stay a draft until you publish them.
          </p>
        </div>
        <nav aria-label="Age group" className="flex flex-wrap gap-2">
          {AGE_GROUPS.map((a) => (
            <Chip key={a} href={`/admin/phases?age=${a}`} on={a === age}>
              {a}
            </Chip>
          ))}
        </nav>
        <p className="text-sm text-ink-200">
          <b className="font-semibold text-ink-100">{age}</b> · {status}
          {set.publishedAt && ` · live since ${when(set.publishedAt)}`}
          {set.draftAt && ` · edited ${when(set.draftAt)}`}
        </p>
      </div>
      <PhasesEditor key={age} age={age} initial={working(set)} live={live(set)} skills={skills} usage={usage} hasDraft={Boolean(set.draft)} />
    </div>
  );
}
