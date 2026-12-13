import Link from 'next/link';
import { requireAnalytics } from '@/lib/auth';
import { rankThemes } from '@/lib/discovery/research';
import { ResearchTabs } from '../tabs';
import { MigrationMissing, loadDiscovery } from '../load';
import { buttonClass } from '@/components/ui/button-style';

export const dynamic = 'force-dynamic';

// Admin → Research → Themes (mock “Research, themes”). Brett only. Ranked by how many answers and notes carry the theme;
// evidence is shown by research code, never an email.
const BASE = '/admin/research/themes';

export default async function ThemesPage({ searchParams }: { searchParams: Promise<{ t?: string | string[] }> }) {
  await requireAnalytics(BASE);
  const d = await loadDiscovery();
  const { people, responses, notes, missing } = d;
  const themes = rankThemes(responses, notes, new Map(people.map((p) => [p.id, p])), new Date());
  const raw = (await searchParams).t;
  const pick = Array.isArray(raw) ? raw[0] : raw;
  const open = themes.find((t) => t.label === pick) ?? themes[0];
  const max = Math.max(1, ...themes.map((t) => t.n));

  return (
    <div className="flex flex-col gap-6 pb-16">
      <div className="flex flex-col gap-1">
        <h1 className="text-[30px] font-bold leading-[1.1]">Research</h1>
        <p className="text-sm text-ink-200">Visible to Brett only · {themes.length} theme{themes.length === 1 ? '' : 's'}, most common first</p>
      </div>
      <ResearchTabs active="themes" d={d} themes={themes.length} />
      {missing && <MigrationMissing />}
      {themes.length === 0 ? (
        <p className="text-sm text-ink-200">No themes yet. Tag an answer or a note on the Answers tab and it shows up here.</p>
      ) : (
        <div className="grid gap-x-10 gap-y-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,380px)]">
          <ol className="flex flex-col">
            {themes.map((t) => (
              <li key={t.label}>
                <Link href={`${BASE}?t=${encodeURIComponent(t.label)}`} aria-current={t.label === open?.label ? 'true' : undefined} className={`grid min-h-14 grid-cols-[36px_minmax(0,1fr)] items-center gap-3 rounded-lg px-3 py-2 hover:bg-surface-200 ${t.label === open?.label ? 'bg-surface-200' : ''}`}>
                  <b className="font-mono text-lg font-medium">{t.n}</b>
                  <span className="flex min-w-0 flex-col gap-1.5">
                    <span className="flex flex-wrap items-center gap-2 text-sm font-medium">
                      {t.label}
                      {t.isNew && <span className="rounded-full bg-surface-300 px-2 py-0.5 text-xs font-medium">New this week</span>}
                    </span>
                    <span aria-hidden="true" className="h-2 rounded-full bg-surface-300">
                      <span className="block h-2 rounded-full bg-rink-100" style={{ width: `${Math.round((t.n / max) * 100)}%` }} />
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ol>
          {open && (
            <aside aria-label={`Evidence for ${open.label}`} className="flex flex-col gap-4 self-start rounded-xl bg-surface-200 p-6 lg:sticky lg:top-6">
              <h2 className="font-body text-sm font-semibold">{open.label}</h2>
              {open.evidence.length === 0 ? (
                <p className="text-sm text-ink-200">No text to show for this theme.</p>
              ) : (
                <ul className="flex flex-col gap-4">
                  {open.evidence.map((e) => (
                    <li key={e.id} className="flex flex-col gap-1">
                      <p className="text-[15px] leading-[23px]">“{e.text}”</p>
                      <span className="font-mono text-xs text-ink-200">{e.code ?? 'Unknown'} · {e.day}</span>
                    </li>
                  ))}
                </ul>
              )}
              <Link href={`/admin/research?theme=${encodeURIComponent(open.label)}`} className={`${buttonClass({ kind: 'text' })} self-start`}>
                Show these {open.n} in Answers
              </Link>
            </aside>
          )}
        </div>
      )}
    </div>
  );
}
