import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireAnalytics } from '@/lib/auth';
import { getFeedbackStore } from '@/lib/feedback/store';
import { titleOf } from '@/lib/feedback/schema';
import { loadDiscovery } from '../../research/load';
import { KindTag, StatusTag, dayTime } from '../parts';
import { StatusControl } from '../status-control';
import { GithubCard } from '../github-card';
import { EmailCard } from '../email-card';
import { usingSupabase } from '@/lib/drills/store';
import { REPO, defaultTitle, githubConfigured } from '@/lib/feedback/github';
import { buttonClass } from '@/components/ui/button-style';

export const dynamic = 'force-dynamic';

// One feedback item (decision 0067): her words, where she was, and where it stands. Brett only.
export default async function FeedbackItemPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireAnalytics(`/admin/feedback/${id}`);
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const store = await getFeedbackStore();
  const [item, d, log, tri, shot] = await Promise.all([store.get(id).catch(() => null), loadDiscovery(), store.mail(id).catch(() => []), store.triage(id).catch(() => null), store.screenshotUrl(id).catch(() => null)]);
  if (!item) notFound();
  const p = d.people.find((x) => x.userId === item.userId);
  const rows: [string, React.ReactNode][] = [
    ['Coach', p ? <Link key="c" href={`/admin/coaches/${p.code}`} className="text-rink-100 hover:underline">{p.firstName ? `${p.firstName} · ` : ''}{p.code}</Link> : 'Unknown'],
    ['Team', item.teamName ?? 'None'],
    ['Page', <span key="p" className="font-mono text-[13px]">{item.pagePath}</span>],
    ['Phone', item.device || 'Not recorded'],
    ['Build', <span key="b" className="font-mono text-[13px]">{item.appVersion || 'Not recorded'}</span>],
    ['Sent', dayTime(item.createdAt)],
    ['Email OK', item.replyOk ? 'Yes' : 'No, don’t email about this'],
  ];

  return (
    <div className="grid items-start gap-x-10 gap-y-8 pb-16 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="flex min-w-0 flex-col gap-6">
        <div className="flex flex-col gap-2">
          <Link href="/admin/feedback" className={buttonClass({ kind: 'text' })}>← Feedback</Link>
          <div className="flex flex-wrap items-center gap-4">
            <KindTag kind={item.kind} />
            <StatusTag status={item.status} />
          </div>
          <h1 className="break-words text-[28px] font-bold leading-[34px]">{titleOf(item.body)}</h1>
        </div>
        <section aria-label="Their words" className="flex max-w-[620px] flex-col gap-1.5">
          <p className="text-xs font-semibold text-ink-200">{p?.firstName ?? 'The coach'} wrote</p>
          <p className="whitespace-pre-wrap break-words text-base leading-6">{item.body}</p>
        </section>
        {(item.themes.length > 0 || tri?.note) && (
          <section aria-label="Triage" className="flex max-w-[620px] flex-col gap-1.5">
            <p className="text-xs font-semibold text-ink-200">Triage</p>
            {item.themes.length > 0 && <p className="flex flex-wrap gap-2">{item.themes.map((t) => <span key={t} className="rounded-full border border-border-200 px-3 py-1 text-[13px]">{t}</span>)}</p>}
            {tri?.note && <p className="break-words text-sm leading-5 text-ink-200">{tri.note}</p>}
          </section>
        )}
        {shot && (
          <section aria-label="Picture of her screen" className="flex max-w-[620px] flex-col gap-1.5">
            <p className="text-xs font-semibold text-ink-200">Her screen when she sent it</p>
            <a href={shot} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-lg border border-border-100">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={shot} alt="What was on her screen when she sent this" className="w-full bg-surface-200" />
            </a>
            <p className="text-[13px] leading-[18px] text-ink-200">Private. The link works for ten minutes; reload the page for a new one.</p>
          </section>
        )}
        <dl className="grid max-w-[460px] grid-cols-[96px_minmax(0,1fr)] gap-x-4 gap-y-2.5 border-t border-border-100 pt-5 text-sm leading-5">
          {rows.map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="text-ink-200">{k}</dt>
              <dd className="min-w-0 break-words">{v}</dd>
            </div>
          ))}
        </dl>
        <EmailCard key={`${item.id}-${tri?.draftReply ? 1 : 0}`} item={{ id: item.id, kind: item.kind, body: item.body, pagePath: item.pagePath, device: item.device, appVersion: item.appVersion, githubIssue: item.githubIssue, createdAt: item.createdAt, replyOk: item.replyOk }} firstName={p?.firstName ?? null} code={p?.code ?? null} canSend={usingSupabase()} log={log} draft={item.replyOk ? tri?.draftReply ?? null : null} />
        {item.resolvedAt && <p className="text-sm text-ink-200">Closed {dayTime(item.resolvedAt)}{item.coachNote ? ` · Note for the coach: “${item.coachNote}”` : ''}</p>}
      </div>

      <aside aria-label="Status" className="flex flex-col gap-3 border-t border-border-100 pt-5 xl:border-l xl:border-t-0 xl:pl-8 xl:pt-0">
        <h2 className="text-lg font-semibold">Status</h2>
        <StatusControl key={item.id} id={item.id} status={item.status} note={item.coachNote} />
        <h2 className="mt-4 border-t border-border-100 pt-5 text-lg font-semibold">GitHub issue</h2>
        <GithubCard key={item.githubIssue ?? 'none'} id={item.id} issue={item.githubIssue} repo={REPO} configured={githubConfigured()} initialTitle={defaultTitle(item)} />
      </aside>
    </div>
  );
}
