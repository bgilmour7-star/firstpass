import { requireAnalytics } from '@/lib/auth';
import { getSiteStore } from '@/lib/site/store';
import type { WaitlistEntry } from '@/lib/site/schema';
import { vanDay } from '@/lib/site/summary';
import { StatusSelect } from '../../leads/status-select';
import { shortDay, td, th } from '../parts';

export const dynamic = 'force-dynamic';

// Admin → Conversions → Associations (decision 0066): associations that asked about Firstpass from "Run an
// association?" on the landing page, a light data point beside coaches and teams. Same rows and status as the
// old Leads page. Brett only: it holds personal emails.

export default async function AssociationsPage() {
  await requireAnalytics('/admin/conversions/associations');
  let list: WaitlistEntry[] = [];
  let missing = false;
  try {
    list = (await (await getSiteStore()).waitlist()).filter((w) => w.kind === 'association');
  } catch (e) {
    if (e instanceof Error && e.message === 'waitlist-migration-missing') missing = true;
    else throw e;
  }
  const counts = (['new', 'emailed', 'call_booked', 'onboarded', 'not_a_fit'] as const).map((k) => [k, list.filter((w) => w.status === k).length] as const);
  const words = { new: 'new', emailed: 'emailed', call_booked: 'call booked', onboarded: 'onboarded', not_a_fit: 'not a fit' };
  return (
    <div className="flex flex-col gap-6 pb-16">
      <div className="flex flex-col gap-1">
        <h1 className="text-[30px] font-bold leading-[1.1]">Conversions</h1>
        <p className="text-sm text-ink-200">Visible to Brett only · {list.length} {list.length === 1 ? 'association' : 'associations'}{counts.filter(([, n]) => n > 0).length ? ` · ${counts.filter(([, n]) => n > 0).map(([k, n]) => `${n} ${words[k]}`).join(' · ')}` : ''}</p>
      </div>
      {missing && (
        <p role="status" className="rounded-xl border border-border-100 bg-surface-200 p-4 text-sm">
          The landing page tables aren’t set up yet. Run <code className="font-mono">supabase/migrations/20261026000000_waitlist_and_analytics.sql</code>, then reload.
        </p>
      )}
      <p className="text-sm text-ink-200">From “Run an association?” on firstpass.coach, newest first. You get an email for each one.</p>
      {list.length === 0 ? (
        !missing && <p className="text-sm text-ink-200">No associations yet.</p>
      ) : (
        <>
          <ul className="flex flex-col md:hidden">
            {list.map((w) => (
              <li key={w.id} className="flex flex-col gap-1 border-t border-border-100 py-3">
                <span className="font-semibold">{w.orgName ?? 'Not given'} <span className="font-mono text-xs font-normal text-ink-200">{shortDay(vanDay(w.createdAt))}</span></span>
                <a href={`mailto:${w.email}`} className="text-[13px] text-rink-100">{w.email}</a>
                <span className="text-[13px] text-ink-200">{w.teamCount ?? '?'} teams · {w.source ?? 'direct'}</span>
                <StatusSelect id={w.id} email={w.email} status={w.status} />
              </li>
            ))}
          </ul>
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[760px] border-collapse text-sm">
              <thead>
                <tr className="text-left text-ink-200">
                  {['Asked', 'Association', 'Email', 'Teams', 'Source', 'Status'].map((h) => (
                    <th key={h} scope="col" className={th}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {list.map((w) => (
                  <tr key={w.id}>
                    <td className={`${td} font-mono text-ink-200`}>{shortDay(vanDay(w.createdAt))}</td>
                    <td className={`${td} ${w.orgName ? '' : 'text-ink-200'}`}>{w.orgName ?? 'Not given'}</td>
                    <td className={td}><a href={`mailto:${w.email}`} className="underline-offset-2 hover:underline">{w.email}</a></td>
                    <td className={`${td} font-mono`}>{w.teamCount ?? '?'}</td>
                    <td className={`${td} font-mono text-[13px]`}>{w.source ?? 'direct'}</td>
                    <td className="border-b border-border-100 py-1.5"><StatusSelect id={w.id} email={w.email} status={w.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
