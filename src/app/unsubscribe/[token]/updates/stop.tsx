'use client';

import { useState, useTransition } from 'react';
import { stopUpdates } from './actions';
import { buttonClass } from '@/components/ui/button-style';

export function StopUpdates({ token }: { token: string }) {
  const [state, setState] = useState<'idle' | 'done' | 'error'>('idle');
  const [pending, start] = useTransition();
  if (state === 'done')
    return (
      <p role="status" className="rounded-xl bg-surface-200 p-4 text-base font-semibold">
        Done. Update emails stopped. You’ll still get practice emails.
      </p>
    );
  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        disabled={pending}
        onClick={() => start(async () => setState((await stopUpdates(token)) ? 'done' : 'error'))}
        className={buttonClass({ size: 'lg' })}
      >
        {pending ? 'One moment…' : 'Stop update emails'}
      </button>
      {state === 'error' && (
        <p role="alert" className="text-sm text-flag-100">
          That didn’t work. Try again, or reply to the email and we’ll do it for you.
        </p>
      )}
    </div>
  );
}
