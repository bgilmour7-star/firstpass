import { requireUser } from '@/lib/auth';
import { getFeedbackStore } from '@/lib/feedback/store';
import { KIND_LABEL, coachState } from '@/lib/feedback/schema';

export const dynamic = 'force-dynamic';

const day = (iso: string) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Vancouver', month: 'short', day: 'numeric' }).format(new Date(iso));

// Your feedback (decision 0067): what you've sent and where it stands, newest first, each state in a word.
export default async function YourFeedbackPage() {
  const coach = await requireUser('/feedback');
  const items = await (await getFeedbackStore()).mine(coach.id).catch(() => []);
  return (
    <div className="mx-auto flex max-w-[720px] flex-col gap-6 pb-16">
      <header className="flex flex-col gap-1">
        <h1 className="font-display text-[32px] font-extrabold leading-9 tracking-[-0.02em]">Your feedback</h1>
        <p className="text-sm text-ink-200">What you’ve sent, and where it stands. Use Send feedback in the left menu any time.</p>
      </header>
      {items.length === 0 ? (
        <p className="text-[15px] leading-6 text-ink-200">Nothing sent yet. If something breaks, confuses you or could be better, tell us with Send feedback in the left menu while it’s fresh.</p>
      ) : (
        <ul className="flex flex-col">
          {items.map((f) => {
            const s = coachState(f);
            return (
              <li key={f.id} className="flex flex-col gap-1.5 border-t border-border-100 py-4">
                <div className="flex items-center gap-3 text-[13px] text-ink-200">
                  <span className="font-mono">{day(f.createdAt)}</span>
                  <span>{KIND_LABEL[f.kind]}</span>
                  <span className={`ml-auto inline-flex items-center gap-2 font-semibold ${s.tone === 'good' ? 'text-good-text' : s.tone === 'quiet' ? 'text-ink-200' : 'text-ink-100'}`}>
                    <i aria-hidden="true" className={`size-2.5 rounded-full ${s.tone === 'good' ? 'bg-good-100' : s.tone === 'quiet' ? 'bg-border-100' : 'bg-rink-100'}`} />
                    {s.label}
                  </span>
                </div>
                <p className="whitespace-pre-wrap break-words text-[15px] leading-6">{f.body}</p>
                {f.coachNote && <p className="text-sm text-ink-200">Brett: {f.coachNote}</p>}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
