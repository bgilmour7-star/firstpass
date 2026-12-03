import type { ReactNode } from 'react';

/**
 * NextUpCard: the one "here's the thing to do next" card, on Home and at the top of a plan.
 * A title, one line, the action, and one quiet way out: Skip. A skip is final, so the prompt never
 * comes back; what was skipped stays reachable where it lives. There is no "Later".
 * Decision 0060: this is the only place the card is styled.
 */
export function NextUpCard({ title, line, action, dismiss, className = '' }: { title: ReactNode; line: ReactNode; action: ReactNode; dismiss?: ReactNode; className?: string }) {
  return (
    <section aria-label="Next up" className={`flex flex-col gap-3 rounded-2xl bg-surface-200 p-4 sm:flex-row sm:items-center sm:gap-5 sm:px-5 sm:py-[18px] ${className}`}>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <b className="font-display text-[19px] font-bold leading-6 sm:text-xl">{title}</b>
        <span className="text-sm text-ink-200">{line}</span>
      </span>
      <span className="flex shrink-0 items-center gap-1 sm:flex-row-reverse">
        {action}
        {dismiss}
      </span>
    </section>
  );
}

/** The quiet text button beside a NextUpCard's action. */
export const nextUpDismiss = 'min-h-11 rounded-full px-3 text-sm text-ink-200 hover:text-ink-100';
