'use client';

import { useState, useTransition } from 'react';
import { createFeedbackIssue } from './actions';

// Make a GitHub ticket from this item. The repo is public, so the card says what goes in it and never offers
// her name, team, email or picture. Her exact words are off unless ticked.
export function GithubCard({ id, issue, repo, configured, initialTitle }: { id: string; issue: number | null; repo: string; configured: boolean; initialTitle: string }) {
  const [title, setTitle] = useState(initialTitle);
  const [summary, setSummary] = useState('');
  const [page, setPage] = useState(true);
  const [device, setDevice] = useState(true);
  const [words, setWords] = useState(false);
  const [made, setMade] = useState<number | null>(issue);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  if (made)
    return (
      <p className="text-sm leading-5">
        <a href={`https://github.com/${repo}/issues/${made}`} target="_blank" rel="noreferrer" className="font-semibold text-rink-100 hover:underline">
          #{made} on GitHub
        </a>
        <span className="block text-[13px] text-ink-200">Use the number, not a link, when you write to the coach.</span>
      </p>
    );

  if (!configured)
    return <p className="text-sm leading-5 text-ink-200">Not connected. Add <code className="font-mono text-[13px]">GITHUB_TOKEN</code> (a token that can write issues on this repo) in Vercel, then redeploy.</p>;

  const create = () =>
    start(async () => {
      setError(null);
      const r = await createFeedbackIssue({ id, title, summary, includePage: page, includeDevice: device, includeWords: words });
      if (r.ok) setMade(r.issue);
      else setError(r.error);
    });

  const ck = 'flex min-h-11 items-center gap-3 text-sm';
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1.5">
        <label htmlFor="gh-title" className="text-xs font-semibold text-ink-200">Title</label>
        <input id="gh-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} className="min-h-11 w-full rounded-md border border-border-200 bg-surface-100 px-3 text-sm" />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="gh-summary" className="text-xs font-semibold text-ink-200">What to fix, in your words</label>
        <textarea id="gh-summary" value={summary} onChange={(e) => setSummary(e.target.value)} rows={3} maxLength={2000} className="w-full rounded-md border border-border-200 bg-surface-100 px-3 py-2 text-sm leading-5" />
      </div>
      <fieldset className="flex flex-col">
        <legend className="mb-1 text-xs font-semibold text-ink-200">Put in the ticket</legend>
        <label className={ck}><input type="checkbox" checked={page} onChange={(e) => setPage(e.target.checked)} className="size-5 accent-rink-100" />Page (ids removed)</label>
        <label className={ck}><input type="checkbox" checked={device} onChange={(e) => setDevice(e.target.checked)} className="size-5 accent-rink-100" />Phone and build</label>
        <label className={ck}><input type="checkbox" checked={words} onChange={(e) => setWords(e.target.checked)} className="size-5 accent-rink-100" />Her exact words</label>
      </fieldset>
      <p className="text-[13px] leading-[18px] text-ink-200">This repo is public. The ticket never gets her name, team, email or picture, and her words only if ticked. What you type in the title and the box goes up exactly as written, so leave out names, emails and phone numbers.</p>
      <button type="button" onClick={create} disabled={pending || title.trim().length < 5} className="min-h-11 rounded-full bg-ink-100 px-6 text-sm font-semibold text-surface-100 disabled:opacity-40">
        {pending ? 'Creating…' : 'Create GitHub issue'}
      </button>
      {error && <p role="alert" className="text-sm text-warn-text">{error}</p>}
    </div>
  );
}
