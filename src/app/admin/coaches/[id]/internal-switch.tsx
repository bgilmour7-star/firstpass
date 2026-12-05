'use client';

import { useState, useTransition } from 'react';
import { setInternal } from '../../conversions/actions';

// Marks this person as one of Brett's own accounts, so Admin → Conversions leaves them out by default.
export function InternalSwitch({ personId, initial }: { personId: string; initial: boolean }) {
  const [on, setOn] = useState(initial);
  const [error, setError] = useState('');
  const [pending, start] = useTransition();
  return (
    <section className="flex flex-col gap-2 border-t border-border-100 pt-5">
      <label className="flex min-h-11 items-center justify-between gap-3 text-sm font-semibold">
        <span>Internal account</span>
        <input
          type="checkbox"
          role="switch"
          checked={on}
          disabled={pending}
          onChange={(e) => {
            const next = e.target.checked;
            setOn(next);
            setError('');
            start(async () => {
              const r = await setInternal(personId, next);
              if (!r.ok) {
                setOn(!next);
                setError(r.error);
              }
            });
          }}
          className="h-5 w-5 accent-rink-100"
        />
      </label>
      <p className="text-[13px] leading-[18px] text-ink-200">Conversions leaves internal accounts out of its numbers unless you include them.</p>
      {error && <p role="alert" className="text-[13px] text-flag-100">{error}</p>}
    </section>
  );
}
