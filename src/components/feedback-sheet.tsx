'use client';

import { useState, useTransition } from 'react';
import { Drawer } from './drawer';
import { sendFeedback } from '@/app/(coach)/feedback/actions';
import { captureScreen } from '@/lib/feedback/capture';
import type { FeedbackPreset } from '@/lib/feedback/open';
import { BODY_MAX, KINDS, KIND_LABEL, KIND_PROMPT, describeDevice, type Kind } from '@/lib/feedback/schema';

// Send feedback (decision 0067): one sheet from the account menu. Three kinds, one text box, and a line
// saying what goes with it, so a coach never has to explain where she was. Sent is confirmed in the sheet.

const KIND_ICON: Record<Kind, string> = {
  broken: 'M12 8v5M12 16.5h.01M10.3 4.2 2.9 17a2 2 0 0 0 1.7 3h14.8a2 2 0 0 0 1.7-3L13.7 4.2a2 2 0 0 0-3.4 0Z',
  idea: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3Z',
  confusing: 'M9.5 9a2.5 2.5 0 1 1 3.6 2.2c-.8.4-1.1 1-1.1 1.8M12 16.5h.01M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z',
};

const UPDATED = 'Couldn’t send. The app may have just been updated. Copy what you wrote, reload this page, and send it again.';

export function FeedbackSheet({ path, onClose, preset }: { path: string; onClose: () => void; preset?: FeedbackPreset }) {
  const [kind, setKind] = useState<Kind>(preset?.kind ?? 'broken');
  const [body, setBody] = useState((preset?.body ?? '').slice(0, BODY_MAX));
  const [replyOk, setReplyOk] = useState(true);
  const [withPicture, setWithPicture] = useState(false);
  const [sent, setSent] = useState(false);
  const [pictureLost, setPictureLost] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const send = () =>
    start(async () => {
      setError(null);
      const standalone = window.matchMedia('(display-mode: standalone)').matches;
      try {
        // The picture is taken now, without this sheet in it. If it can't be taken, the feedback still goes.
        const shot = withPicture ? await captureScreen() : null;
        const r = await sendFeedback({ kind, body, pagePath: path, device: describeDevice(navigator.userAgent, standalone), replyOk }, shot ?? undefined);
        if (r.ok) {
          setPictureLost(withPicture && (!shot || !!r.pictureFailed));
          setSent(true);
        } else setError(r.error);
      } catch {
        // Most often the app was updated after this page loaded, so the old page calls an action that no longer
        // exists. Keep her words and say what to do, instead of letting the error take the whole page down.
        setError(UPDATED);
      }
    });

  if (sent)
    return (
      <Drawer title="Sent. Thank you." onClose={onClose} footer={<button type="button" onClick={onClose} className="min-h-11 rounded-full bg-ink-100 px-6 text-sm font-semibold text-surface-100">Done</button>}>
        <p role="status" className="text-[15px] leading-6">
          Brett reads every one. {replyOk ? 'If it needs an answer, you’ll get an email.' : 'We won’t email you about this one.'} You can see it any time under Your feedback.
          {pictureLost ? ' The picture of your screen didn’t go with it, but your message did.' : ''}
        </p>
      </Drawer>
    );

  return (
    <Drawer
      title="Send feedback"
      kicker="Brett reads every one"
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={send} disabled={pending || body.trim().length < 5} className="min-h-11 rounded-full bg-ink-100 px-6 text-sm font-semibold text-surface-100 disabled:opacity-40">
            {pending ? 'Sending…' : 'Send'}
          </button>
          {error && (
            <p role="alert" className="basis-full text-sm text-warn-text">
              {error}
            </p>
          )}
        </>
      }
    >
      <div className="flex flex-col gap-5">
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-sm font-semibold">What is it?</legend>
          <div className="grid grid-cols-3 gap-2">
            {KINDS.map((k) => (
              <button
                key={k}
                type="button"
                aria-pressed={kind === k}
                onClick={() => setKind(k)}
                className={`flex min-h-16 flex-col items-center justify-center gap-1 rounded-xl border text-sm ${kind === k ? 'border-ink-100 bg-ink-100 font-semibold text-surface-100' : 'border-border-100 hover:border-ink-200'}`}
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d={KIND_ICON[k]} />
                </svg>
                {KIND_LABEL[k]}
              </button>
            ))}
          </div>
        </fieldset>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="fb-body" className="text-sm font-semibold">
            {KIND_PROMPT[kind]}
          </label>
          <textarea id="fb-body" value={body} onChange={(e) => setBody(e.target.value)} maxLength={BODY_MAX} rows={5} className="w-full rounded-md border border-border-100 bg-surface-100 px-3 py-2 text-[15px] leading-6" />
          <p className="text-[13px] text-ink-200">No kids’ names, please.</p>
        </div>

        <p className="text-[13px] leading-5 text-ink-200">
          Sent with it: this page ({path}), your team, your phone or computer and the app version. Nothing else.
        </p>

        <div className="flex flex-col gap-1">
          <label className="flex min-h-11 items-center gap-3 text-sm">
            <input type="checkbox" checked={withPicture} onChange={(e) => setWithPicture(e.target.checked)} className="size-5 accent-rink-100" />
            Include a picture of this screen
          </label>
          <p className="pl-8 text-[13px] leading-5 text-ink-200">Taken when you press Send, without this sheet. Only Brett sees it. It shows what’s on the page, including your team name and anything typed there.</p>
        </div>

        <label className="flex min-h-11 items-center gap-3 text-sm">
          <input type="checkbox" checked={replyOk} onChange={(e) => setReplyOk(e.target.checked)} className="size-5 accent-rink-100" />
          OK to email me about this
        </label>
      </div>
    </Drawer>
  );
}
