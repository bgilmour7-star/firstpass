import { NextUpCard, nextUpDismiss } from '@/components/ui/next-up-card';
import { skipPrompt } from '../../actions';
import { LinkButton } from '@/components/ui/button';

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
        <LinkButton size="lg" href={`/plans/${practiceId}/check-in`}>
          Check in
        </LinkButton>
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
