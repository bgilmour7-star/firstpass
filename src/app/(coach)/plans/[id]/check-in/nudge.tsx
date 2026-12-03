import Link from 'next/link';
import { NextUpCard, nextUpDismiss } from '@/components/ui/next-up-card';
import { skipPrompt } from '../../actions';

// Opening the next plan asks about the last practice first, if you haven't checked in on it and haven't
// skipped it. Skip is final: it's saved, and nothing asks about that practice again. The practice's own
// card and page still offer the check-in. It never blocks planning.
export function CheckinNudge({ practiceId, day }: { practiceId: string; day: string }) {
  return (
    <NextUpCard
      className="mb-5"
      title={`First, how did ${day} go?`}
      line="About 20 seconds. It shapes this plan."
      action={
        <Link href={`/plans/${practiceId}/check-in`} className="inline-flex h-12 items-center justify-center rounded-full bg-rink-100 px-7 text-[15px] font-semibold text-surface-100 hover:bg-rink-200">
          Check in
        </Link>
      }
      dismiss={
        <form action={skipPrompt.bind(null, 'plan', 'checkin', practiceId)}>
          <button type="submit" className={nextUpDismiss}>
            Skip
          </button>
        </form>
      }
    />
  );
}
