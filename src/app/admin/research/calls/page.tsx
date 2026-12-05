import Link from 'next/link';
import { requireAnalytics } from '@/lib/auth';
import { CALL_TIMES, labelOf } from '@/lib/discovery/schema';
import { callBoard, rankThemes } from '@/lib/discovery/research';
import { ResponseActions } from '../controls';
import { ResearchTabs } from '../tabs';
import { MigrationMissing, loadDiscovery, shortDay } from '../load';

export const dynamic = 'force-dynamic';

// Admin → Research → Calls and gift cards (mock “Research, calls”). Brett only: the cards carry emails and phone numbers.
export default async function CallsPage() {
  await requireAnalytics('/admin/research/calls');
  const d = await loadDiscovery();
  const { people, responses, missing } = d;
  const byId = new Map(people.map((p) => [p.id, p]));
  const board = callBoard(responses);

  return (
    <div className="flex flex-col gap-6 pb-16">
      <div className="flex flex-col gap-1">
        <h1 className="text-[30px] font-bold leading-[1.1]">Research</h1>
        <p className="text-sm text-ink-200">Visible to Brett only · calls people asked for, and the gift cards that go with them</p>
      </div>
      <ResearchTabs active="calls" d={d} themes={rankThemes(responses, d.notes, new Map(), new Date()).length} />
      {missing && <MigrationMissing />}
      <ul aria-label="Gift cards" className="grid grid-cols-2 gap-6 border-y border-border-100 py-[18px] sm:max-w-md">
        <li className="flex flex-col gap-0.5">
          <b className={`font-mono text-[30px] font-medium leading-[34px] ${board.cards.owed > 0 ? 'text-whistle-100' : ''}`}>{board.cards.owed}</b>
          <span className="text-sm text-ink-200">gift card{board.cards.owed === 1 ? '' : 's'} to send</span>
        </li>
        <li className="flex flex-col gap-0.5">
          <b className="font-mono text-[30px] font-medium leading-[34px]">{board.cards.sent}</b>
          <span className="text-sm text-ink-200">sent</span>
        </li>
      </ul>
      <div className="grid gap-6 lg:grid-cols-3">
        {board.columns.map((c) => (
          <section key={c.status} aria-label={c.label} className="flex min-w-0 flex-col gap-3">
            <h2 className="flex items-baseline justify-between font-body text-sm font-semibold">
              {c.label} <span className="font-mono text-ink-200">{c.rows.length}</span>
            </h2>
            {c.rows.length === 0 ? (
              <p className="text-sm text-ink-200">None.</p>
            ) : (
              <ul className="flex flex-col gap-3">
                {c.rows.map((r) => {
                  const p = byId.get(r.personId);
                  return (
                    <li key={r.id} className="flex flex-col gap-2 rounded-xl border border-border-100 p-4">
                      <span className="text-[13px] text-ink-200">
                        <span className="font-mono">{shortDay(r.createdAt)}</span> ·{' '}
                        {p ? <Link href={`/admin/coaches/${p.code}`} className="font-mono text-rink-100 hover:underline">{p.code}</Link> : 'Unknown'}
                      </span>
                      <span className="text-[13px] text-ink-200">{[r.callTimes.map((t) => labelOf(CALL_TIMES, t)).filter(Boolean).join(', ') || 'Any time', r.phone ?? 'email'].join(' · ')}</span>
                      {!r.readOnly && <ResponseActions id={r.id} wantsCall={r.wantsCall} callStatus={r.callStatus} giftCard={r.giftCard} />}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}
