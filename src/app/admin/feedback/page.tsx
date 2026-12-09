import Link from 'next/link';
import { requireAnalytics } from '@/lib/auth';
import { getFeedbackStore } from '@/lib/feedback/store';
import { FILTERS, matches, titleOf, type FilterId } from '@/lib/feedback/schema';
import { loadDiscovery } from '../research/load';
import { KindTag, StatusTag, shortDay } from './parts';

export const dynamic = 'force-dynamic';

// Admin → Feedback (decision 0067). Brett only: coaches' words, with a research code beside each coach.
const BASE = '/admin/feedback';
const CHIP: Record<FilterId, string> = { all: 'All', new: 'New', broken: 'Broken', idea: 'Ideas', confusing: 'Confusing', reply: 'Needs reply', github: 'On GitHub' };

export default async function FeedbackInboxPage({ searchParams }: { searchParams: Promise<{ f?: string | string[] }> }) {
  await requireAnalytics(BASE);
  const raw = (await searchParams).f;
  const want = (Array.isArray(raw) ? raw[0] : raw) ?? 'all';
  const f: FilterId = (FILTERS as readonly string[]).includes(want) ? (want as FilterId) : 'all';
  const [items, d] = await Promise.all([getFeedbackStore().then((s) => s.all()).catch(() => []), loadDiscovery()]);
  const who = new Map(d.people.filter((p) => p.userId).map((p) => [p.userId as string, p]));
  const shown = items.filter((i) => matches(i, f));
  const weekAgo = Date.now() - 7 * 86_400_000;
  const stats = [
    { n: items.filter((i) => i.status === 'new').length, label: 'New' },
    { n: items.filter((i) => i.kind === 'broken' && !['done', 'declined', 'answered'].includes(i.status)).length, label: 'Bugs open' },
    { n: items.filter((i) => matches(i, 'reply')).length, label: 'Need a reply' },
    { n: items.filter((i) => i.resolvedAt && new Date(i.resolvedAt).getTime() > weekAgo).length, label: 'Closed this week' },
  ];
  const since = items.length ? shortDay(items[items.length - 1].createdAt) : null;

  return (
    <div className="flex flex-col gap-6 pb-16">
      <div className="flex flex-col gap-1">
        <h1 className="text-[30px] font-bold leading-[1.1]">Feedback</h1>
        <p className="text-sm text-ink-200">Visible to Brett only{since ? ` · Since ${since}` : ''}</p>
      </div>

      <ul aria-label="Headline numbers" className="grid grid-cols-2 gap-6 border-y border-border-100 py-4 md:grid-cols-4">
        {stats.map((s) => (
          <li key={s.label} className="flex flex-col">
            <span className="font-display text-[28px] font-bold leading-8">{s.n}</span>
            <span className="text-[13px] text-ink-200">{s.label}</span>
          </li>
        ))}
      </ul>

      <nav aria-label="Filter feedback" className="flex flex-wrap gap-2">
        {FILTERS.map((id) => {
          const n = items.filter((i) => matches(i, id)).length;
          const on = id === f;
          return (
            <Link key={id} href={id === 'all' ? BASE : `${BASE}?f=${id}`} aria-current={on ? 'true' : undefined} className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm ${on ? 'border-ink-100 bg-ink-100 font-semibold text-surface-100' : 'border-border-200 hover:bg-surface-200'}`}>
              {CHIP[id]}
              <span className="font-mono text-xs opacity-80">{n}</span>
            </Link>
          );
        })}
      </nav>

      {shown.length === 0 ? (
        <p className="text-sm text-ink-200">{items.length ? 'Nothing matches this filter.' : 'No feedback yet. Coaches send it from Send feedback in the left menu.'}</p>
      ) : (
        <ol className="flex flex-col">
          {shown.map((i) => {
            const p = i.userId ? who.get(i.userId) : undefined;
            const coach = p ? `${p.firstName ? `${p.firstName} · ` : ''}${p.code}` : 'Coach';
            return (
              <li key={i.id} className="border-t border-border-100">
                <Link href={`${BASE}/${i.id}`} className="grid gap-x-6 gap-y-1.5 py-4 hover:bg-surface-200 md:grid-cols-[minmax(0,1fr)_150px]">
                  <div className="flex min-w-0 flex-col gap-1">
                    <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-ink-200">
                      {i.status === 'new' && <span className="sr-only">Unread. </span>}
                      <KindTag kind={i.kind} />
                      <span className="font-mono">{shortDay(i.createdAt)}</span>
                    </span>
                    <span className={`break-words text-[15px] leading-6 ${i.status === 'new' ? 'font-semibold' : ''}`}>{titleOf(i.body)}</span>
                    {i.themes.length > 0 && <span className="flex flex-wrap gap-1.5 text-[13px] text-ink-200">{i.themes.slice(0, 2).map((t) => <span key={t} className="rounded-full border border-border-200 px-2.5">{t}</span>)}</span>}
                    <span className="break-words text-[13px] text-ink-200">{[coach, i.teamName, i.pagePath, i.device].filter(Boolean).join(' · ')}</span>
                  </div>
                  <div className="flex items-start gap-3 md:flex-col md:items-end">
                    <StatusTag status={i.status} />
                    {i.githubIssue && <span className="font-mono text-[13px] text-ink-200">#{i.githubIssue}</span>}
                  </div>
                </Link>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
