import { requireAdmin } from '@/lib/auth';
import { library, topicById } from '@/lib/skills/library';
import { spine, themes, themeProblems } from '@/lib/skills/themes';

export const dynamic = 'force-dynamic';

// Admin → Themes (decision 0059, 16.2): the season spine, read-only, so the head coach and Brett can review
// the phase and theme names before any coach sees them. The content is content/skills/themes.json.
export default async function ThemesPage() {
  await requireAdmin('/admin/themes');
  const problems = themeProblems(themes);
  const live = (topicId: string) => library.skills.filter((s) => s.topic === topicId).length;
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold leading-8">Themes</h1>
        <p className="text-sm text-ink-200">
          The season as a playlist: {themes.phases.length} phases, {themes.themes.length} themes, in order. Each theme teaches one topic.
          {themes.draft && ' Names are drafts until a coach has seen them.'}
        </p>
      </div>
      {problems.length > 0 && (
        <ul className="rounded-md border border-flag-100 p-3 text-sm text-flag-100">
          {problems.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      )}
      <ol className="flex flex-col gap-5">
        {spine.map((p, i) => (
          <li key={p.id} className="rounded-xl border border-border-100 bg-surface-100 p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-lg font-bold">
                <span className="text-ink-200">Phase {i + 1} · </span>
                {p.name}
              </h2>
              {themes.draft && <span className="rounded-full bg-surface-200 px-2.5 py-0.5 text-xs text-ink-200">Draft</span>}
            </div>
            <ul className="mt-2 flex flex-col">
              {p.themes.map((t) => {
                const topic = topicById.get(t.topic);
                return (
                  <li key={t.id} className="grid gap-x-4 border-t border-border-100 py-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
                    <div>
                      <p className="font-semibold">{t.name}</p>
                      <p className="text-xs text-ink-200">
                        {topic?.area} · {topic?.name} · {live(t.topic)} skills
                      </p>
                    </div>
                    <p className="text-sm text-ink-200">{t.teaches}</p>
                  </li>
                );
              })}
            </ul>
          </li>
        ))}
      </ol>
    </div>
  );
}
