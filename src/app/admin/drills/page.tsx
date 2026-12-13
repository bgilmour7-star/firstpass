import Link from 'next/link';
import { getDrillStore } from '@/lib/drills/store';
import { STATUSES, STATUS_LABEL, type Status } from '@/lib/drills/schema';
import { DiagramFlag, GROUP_MODEL_LABEL, StatusPill } from '@/components/status';
import { Rink } from '@/components/ds';
import { getRequestStore } from '@/lib/requests/store';
import { isOpen } from '@/lib/requests/schema';
import { ReviewSearch } from './search';
import { parseFilters } from '@/lib/drills/review-filters';
import { cardTags, withOpenRequests } from '@/lib/drills/facets';

export const dynamic = 'force-dynamic';

// The review queue: drills that need a person first, then the rest by status.
export default async function DrillQueue({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const one = (k: string) => (typeof params[k] === 'string' ? (params[k] as string) : null);
  const status = one('status');
  const q = one('q');
  const initialFilters = parseFilters(one);
  const filter = STATUSES.includes(status as Status) ? (status as Status) : null;
  const [all, requests] = await Promise.all([(await getDrillStore()).list(), getRequestStore().then((r) => r.all()).catch(() => [])]);
  const names = new Map(all.map((d) => [d.id, d.funName]));
  // Coaches' requests that are still open: drafted ones first, they're waiting for you (decision 0018).
  const asks = requests.filter(isOpen).sort((a, b) => Number(b.state === 'drafted') - Number(a.state === 'drafted') || b.createdAt.localeCompare(a.createdAt));
  const counts = Object.fromEntries(STATUSES.map((s) => [s, all.filter((d) => d.status === s).length])) as Record<Status, number>;
  const waitingOnClaude = all.filter((d) => d.openRequests > 0).length;

  const order: Record<Status, number> = { in_review: 0, draft: 1, approved: 2, live: 3, archived: 4 };
  const shown = all
    // Archived drills stay out of the way: only their own tab shows them.
    .filter((d) => (filter ? d.status === filter : d.status !== 'archived'))
    .sort((a, b) => order[a.status] - order[b.status] || a.openRequests - b.openRequests || a.funName.localeCompare(b.funName));

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold leading-8">Drill review</h1>
          <p className="text-sm text-ink-200">
            One drill at a time. Approved drills go live to coaches when you say so.
            {waitingOnClaude > 0 && ` ${waitingOnClaude} waiting on a diagram change.`}
          </p>
        </div>
      </div>

      {asks.length > 0 && (
        <section aria-labelledby="from-coaches" className="flex flex-col gap-2">
          <h2 id="from-coaches" className="text-sm font-semibold">
            From coaches <span className="font-mono text-xs text-ink-200">{asks.length}</span>
          </h2>
          <ul className="flex flex-col">
            {asks.map((r) => {
              const name = r.drillId ? names.get(r.drillId) : undefined;
              const ready = r.state === 'drafted';
              const title = r.kind === 'new' ? (ready && name ? `Draft ready: ${name}` : 'New drill') : `${ready ? 'Change ready' : 'Change'}: ${name ?? 'a drill'}`;
              return (
                <li key={r.id}>
                  <Link
                    href={r.kind === 'new' && ready && r.drillId ? `/admin/drills/${r.drillId}` : `/admin/requests/${r.id}`}
                    className="grid gap-x-4 gap-y-0.5 border-b border-border-100 py-2.5 text-sm hover:bg-surface-200 sm:grid-cols-[minmax(0,1fr)_auto]"
                  >
                    <span className="min-w-0 truncate">
                      {ready && <span aria-hidden="true" className="mr-2 inline-block h-2 w-2 rounded-full bg-whistle-100" />}
                      <b className="font-semibold">{title}</b>
                      <span className="text-ink-200"> · “{r.description}”</span>
                    </span>
                    <span className="text-ink-200">
                      {r.requesterName ?? 'A coach'}
                      {r.teamName ? `, ${r.teamName}` : ''} · {ready ? 'Waiting for you' : 'Waiting for the draft'}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <ReviewSearch
        initialQ={q ?? ''}
        tab={filter ? STATUS_LABEL[filter] : null}
        initialFilters={initialFilters}
        status={filter}
        tabs={[
          { label: 'All', status: null, count: all.length - counts.archived, on: !filter },
          ...STATUSES.filter((s) => s !== 'archived' || counts.archived > 0).map((s) => ({ label: STATUS_LABEL[s], status: s, count: counts[s], on: filter === s })),
        ]}
        empty={
          <p className="rounded-md border border-dashed border-border-100 p-8 text-center text-sm text-ink-200">
            No drills here. {filter ? 'Try another status.' : 'Add drill files to content/drills and run the seed script.'}
          </p>
        }
        items={shown.map((d) => {
          const tags = cardTags(d.facets);
          return {
          id: d.id,
          funName: d.funName,
          plainName: d.plainName,
          facets: withOpenRequests(d.facets, d.openRequests),
          card: (
            <Link
              href={`/admin/drills/${d.id}`}
              className="grid grid-cols-[112px_minmax(0,1fr)] items-center gap-4 rounded-md border border-border-100 p-3 hover:border-ink-200 sm:grid-cols-[160px_minmax(0,1fr)_auto]"
            >
              <Rink spec={d.diagram} title={d.funName} detail="thumb" className="rounded-sm" />
              <div className="flex min-w-0 flex-col gap-1">
                <span className="font-display text-lg font-bold leading-6">{d.funName}</span>
                <span className="text-sm text-ink-200">
                  {d.plainName} · <span className="font-mono">{d.minutes} min</span>
                </span>
                <span className="flex flex-wrap gap-1.5 pt-1 sm:hidden">
                  <StatusPill status={d.status} />
                  <DiagramFlag count={d.openRequests} />
                </span>
                <span className="text-xs text-ink-200">
                  {d.groupModel === 'basic' && d.levelCount > 1 ? `Together · ${d.levelCount} levels` : GROUP_MODEL_LABEL[d.groupModel]}{tags.ages.length > 0 && ` · Ages ${tags.ages.join(', ')}`}
                </span>
                {tags.groups.length > 0 ? (
                  <span className="flex flex-wrap gap-1 pt-0.5">
                    {tags.groups.map((g) => (
                      <span key={g.name} className={`rounded-full border border-rink-100 px-2 py-0.5 text-xs leading-4 ${g.level === 2 ? 'bg-rink-100 font-semibold text-surface-100' : 'bg-rink-100/10 text-rink-200'}`}>
                        {g.name}
                        <span className="sr-only">, {g.level === 2 ? 'Main' : 'Some'}</span>
                      </span>
                    ))}
                  </span>
                ) : (
                  <span className="text-xs text-ink-200">No skill groups tagged</span>
                )}
                {tags.skills.length > 0 && (
                  <span className="line-clamp-2 text-xs text-ink-200">
                    Skills:{' '}
                    {tags.skills.map((k, i) => (
                      <span key={k.name} className={k.level === 2 ? 'font-semibold text-ink-100' : undefined}>
                        {i > 0 && ', '}
                        {k.name}
                      </span>
                    ))}
                  </span>
                )}
              </div>
              <div className="hidden flex-col items-end gap-1.5 sm:flex">
                <StatusPill status={d.status} />
                <DiagramFlag count={d.openRequests} />
              </div>
            </Link>
          ),
          };
        })}
      />
    </div>
  );
}
