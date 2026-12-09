'use client';

import { useState, useTransition } from 'react';
import { FINAL, STATUSES, STATUS_LABEL, isFinal, type Status } from '@/lib/feedback/schema';
import { setFeedbackStatus } from './actions';

// Where the item stands. Done, Answered and Won't do close it, and take a note for the coach.
export function StatusControl({ id, status, note }: { id: string; status: Status; note: string | null }) {
  const [pick, setPick] = useState<Status>(status);
  const [text, setText] = useState(note ?? '');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  // After a closing email that failed or had no address, Save stays on so Brett can try the email again.
  const [retry, setRetry] = useState(false);
  const [pending, start] = useTransition();
  const changed = pick !== status || (isFinal(pick) && text.trim() !== (note ?? '')) || (retry && isFinal(pick));

  const save = () =>
    start(async () => {
      setMsg(null);
      const r = await setFeedbackStatus({ id, status: pick, note: isFinal(pick) ? text.trim() || null : null });
      setRetry(r.ok && (r.email === 'failed' || r.email === 'no-address'));
      setMsg(
        r.ok
          ? {
              ok: r.email !== 'failed' && r.email !== 'no-address',
              text:
                r.email === 'sent' ? 'Saved. The coach was emailed.'
                : r.email === 'failed' ? 'Saved, but the email didn’t go out. Press Save to try again.'
                : r.email === 'no-address' ? 'Saved, but there’s no address to email yet. Press Save to try again once it’s set up.'
                : r.email === 'off' ? 'Saved. She asked not to be emailed.'
                : 'Saved.',
            }
          : { ok: false, text: r.error },
      );
    });

  return (
    <div className="flex flex-col gap-3">
      <div role="group" aria-label="Status" className="flex flex-wrap gap-2">
        {STATUSES.map((s) => (
          <button key={s} type="button" aria-pressed={pick === s} onClick={() => setPick(s)} className={`min-h-11 rounded-full border px-4 text-sm ${pick === s ? 'border-ink-100 bg-ink-100 font-semibold text-surface-100' : 'border-border-200 hover:bg-surface-200'}`}>
            {STATUS_LABEL[s]}
          </button>
        ))}
      </div>
      {FINAL.includes(pick) && (
        <div className="flex flex-col gap-1.5">
          <label htmlFor="fb-note" className="text-xs font-semibold text-ink-200">
            Note for the coach (optional)
          </label>
          <input id="fb-note" value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} className="min-h-11 w-full rounded-md border border-border-200 bg-surface-100 px-3 text-sm" />
        </div>
      )}
      <p className="text-[13px] leading-[18px] text-ink-200">Done, Answered and Won’t do close the item and email the coach once, if she said that’s OK. New, Triaged and Planned send nothing.</p>
      <div className="flex items-center gap-3">
        <button type="button" onClick={save} disabled={!changed || pending} className="min-h-11 rounded-full bg-ink-100 px-6 text-sm font-semibold text-surface-100 disabled:opacity-40">
          {pending ? 'Saving…' : 'Save'}
        </button>
        {msg && (
          <span role={msg.ok ? 'status' : 'alert'} className={`text-sm ${msg.ok ? 'text-good-text' : 'text-warn-text'}`}>
            {msg.text}
          </span>
        )}
      </div>
    </div>
  );
}
