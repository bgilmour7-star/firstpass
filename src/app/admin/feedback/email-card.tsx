'use client';

import { useMemo, useState, useTransition } from 'react';
import { ADDONS, ADDON_LABEL, TEMPLATES, TEMPLATE_LABEL, draftMessage, subjectFor, type AddonId, type TemplateId } from '@/lib/feedback/compose';
import type { Feedback, MailEntry } from '@/lib/feedback/schema';
import { logFeedbackCopy, mailAppLink, sendFeedbackReply } from './actions';

type Item = Pick<Feedback, 'id' | 'kind' | 'body' | 'pagePath' | 'device' | 'appVersion' | 'githubIssue' | 'createdAt' | 'replyOk'>;

const VIA: Record<MailEntry['via'], string> = { firstpass: 'Sent from Firstpass', 'mail-app': 'Opened in a mail app', copy: 'Copied' };
const stamp = (iso: string) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Vancouver', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date(iso));

// Email the coach from the item (decision 0067): pick a start, add the lines you want, edit it, send. The address
// is never on this page: Send and Open in my mail app look it up on the server when pressed.
export function EmailCard({ item, firstName, code, canSend, log, draft }: { item: Item; firstName: string | null; code: string | null; canSend: boolean; log: MailEntry[]; draft?: string | null }) {
  // The morning run's draft is one more place to start from; it is never sent on its own.
  const [tpl, setTpl] = useState<TemplateId | 'claude'>(draft ? 'claude' : 'looking');
  const [adds, setAdds] = useState<AddonId[]>(['words']);
  const fresh = useMemo(() => (tpl === 'claude' && draft ? { subject: subjectFor('looking', item), body: draft } : { subject: subjectFor(tpl === 'claude' ? 'looking' : tpl, item), body: draftMessage(tpl === 'claude' ? 'looking' : tpl, adds, item, firstName) }), [tpl, adds, item, firstName, draft]);
  const [edited, setEdited] = useState<{ subject?: string; body?: string }>({});
  const subject = edited.subject ?? fresh.subject;
  const body = edited.body ?? fresh.body;
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();

  // Picking a start or an add-on rewrites the draft, so it also drops edits made to the old one.
  const pickTemplate = (t: TemplateId | 'claude') => { setTpl(t); setEdited({}); setMsg(null); };
  const toggle = (a: AddonId) => { setAdds((c) => (c.includes(a) ? c.filter((x) => x !== a) : [...c, a])); setEdited({}); setMsg(null); };
  const input = { id: item.id, subject, body };

  const send = () => start(async () => { setMsg(null); const r = await sendFeedbackReply(input); setMsg(r.ok ? { ok: true, text: 'Sent.' } : { ok: false, text: r.error }); });
  const openMail = () => start(async () => {
    setMsg(null);
    const r = await mailAppLink(input);
    if (!r.ok) return setMsg({ ok: false, text: r.error });
    window.location.href = r.url;
    setMsg({ ok: true, text: 'Opened in your mail app.' });
  });
  const copy = () => start(async () => {
    setMsg(null);
    try {
      await navigator.clipboard.writeText(`${subject}\n\n${body}`);
    } catch {
      return setMsg({ ok: false, text: 'Couldn’t copy. Select the text and copy it.' });
    }
    const r = await logFeedbackCopy({ id: item.id, via: 'copy', subject });
    setMsg(r.ok ? { ok: true, text: 'Copied.' } : { ok: false, text: r.error });
  });

  const chip = (on: boolean) => `min-h-11 rounded-full border px-4 text-sm ${on ? 'border-ink-100 bg-ink-100 font-semibold text-surface-100' : 'border-border-200 hover:bg-surface-200'}`;
  const sendOff = !canSend || !item.replyOk;

  return (
    <section aria-label="Email the coach" className="flex max-w-[620px] flex-col gap-4 border-t border-border-100 pt-6">
      <h2 className="text-lg font-semibold">Email {firstName ?? 'the coach'}{code ? ` · ${code}` : ''}</h2>
      <div className="flex flex-col gap-1.5">
        <p className="text-xs font-semibold text-ink-200">Start from</p>
        <div role="group" aria-label="Start from" className="flex flex-wrap gap-2">
          {draft && <button type="button" aria-pressed={tpl === 'claude'} onClick={() => pickTemplate('claude')} className={chip(tpl === 'claude')}>Claude’s draft</button>}
          {TEMPLATES.map((t) => <button key={t} type="button" aria-pressed={tpl === t} onClick={() => pickTemplate(t)} className={chip(tpl === t)}>{TEMPLATE_LABEL[t]}</button>)}
        </div>
      </div>
      {tpl !== 'claude' && (
        <div className="flex flex-col gap-1.5">
          <p className="text-xs font-semibold text-ink-200">Add</p>
          <div role="group" aria-label="Add" className="flex flex-wrap gap-2">
            {ADDONS.filter((a) => a !== 'ticket' || item.githubIssue).map((a) => <button key={a} type="button" aria-pressed={adds.includes(a)} onClick={() => toggle(a)} className={chip(adds.includes(a))}>{ADDON_LABEL[a]}</button>)}
          </div>
        </div>
      )}
      <div className="flex flex-col gap-1.5">
        <label htmlFor="fb-subject" className="text-xs font-semibold text-ink-200">Subject</label>
        <input id="fb-subject" value={subject} maxLength={200} onChange={(e) => setEdited((c) => ({ ...c, subject: e.target.value }))} className="min-h-11 w-full rounded-md border border-border-200 bg-surface-100 px-3 text-sm" />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="fb-message" className="text-xs font-semibold text-ink-200">Message</label>
        <textarea id="fb-message" value={body} rows={10} maxLength={5000} onChange={(e) => setEdited((c) => ({ ...c, body: e.target.value }))} className="w-full rounded-md border border-border-200 bg-surface-100 px-3 py-2 text-sm leading-6" />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={send} disabled={sendOff || pending} className="min-h-11 rounded-full bg-ink-100 px-6 text-sm font-semibold text-surface-100 disabled:opacity-40">{pending ? 'Working…' : 'Send from Firstpass'}</button>
        <button type="button" onClick={openMail} disabled={sendOff || pending} className="min-h-11 rounded-full border border-border-200 px-5 text-sm hover:bg-surface-200 disabled:opacity-40">Open in my mail app</button>
        <button type="button" onClick={copy} disabled={pending} className="min-h-11 rounded-full border border-border-200 px-5 text-sm hover:bg-surface-200 disabled:opacity-40">Copy</button>
        {msg && <span role={msg.ok ? 'status' : 'alert'} className={`text-sm ${msg.ok ? 'text-good-text' : 'text-warn-text'}`}>{msg.text}</span>}
      </div>
      <p className="text-[13px] leading-[18px] text-ink-200">
        {item.replyOk ? `${firstName ?? 'The coach'} said it’s OK to email about this.` : 'This coach asked not to be emailed about this. Send is off.'}
        {!canSend && item.replyOk ? ' Sending needs the live app; here you can copy.' : ''} Mail is logged on the item.
      </p>
      {log.length > 0 && (
        <ul aria-label="Mail on this item" className="flex flex-col gap-1 text-sm text-ink-200">
          {log.map((m) => <li key={m.id}>{stamp(m.createdAt)} · {m.kind === 'resolution' ? 'Closing email sent' : VIA[m.via]} · {m.subject}</li>)}
        </ul>
      )}
    </section>
  );
}
