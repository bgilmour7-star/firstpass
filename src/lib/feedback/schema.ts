import { z } from 'zod';

// Coach feedback (decision 0067): a bug, an idea or "this is confusing", sent from anywhere in the app.

export const KINDS = ['broken', 'idea', 'confusing'] as const;
export type Kind = (typeof KINDS)[number];
export const KIND_LABEL: Record<Kind, string> = { broken: 'Broken', idea: 'Idea', confusing: 'Confusing' };
/** The text box prompt changes with the kind, so a coach knows what to write. */
export const KIND_PROMPT: Record<Kind, string> = {
  broken: 'What happened, and what did you expect?',
  idea: 'What would make your practices easier?',
  confusing: 'What did you expect to see or do here?',
};

export const STATUSES = ['new', 'triaged', 'planned', 'done', 'answered', 'declined'] as const;
export type Status = (typeof STATUSES)[number];
/** Done, Answered and Won't do end the item: the coach gets one email (decision 0067). */
export const FINAL: readonly Status[] = ['done', 'answered', 'declined'];
export const isFinal = (s: Status) => FINAL.includes(s);

/** Brett's words for each status. */
export const STATUS_LABEL: Record<Status, string> = { new: 'New', triaged: 'Triaged', planned: 'Planned', done: 'Done', answered: 'Answered', declined: 'Won’t do' };

export const DAILY_LIMIT = 10;
export const BODY_MAX = 2000;
export const BODY_MIN = 5;

export const feedbackInput = z.object({
  kind: z.enum(KINDS),
  body: z.string().trim().min(BODY_MIN, 'Say a bit more, so we can see what you mean.').max(BODY_MAX, 'That’s a bit long. Keep it under 2000 characters.'),
  pagePath: z.string().trim().max(200).regex(/^\//, 'Bad page').catch('/'),
  device: z.string().trim().max(120).catch(''),
  replyOk: z.boolean(),
});
export type FeedbackInput = z.infer<typeof feedbackInput>;

export type Feedback = {
  id: string;
  userId: string;
  teamId: string | null;
  /** Admin reads only; null on a coach's own list. */
  teamName: string | null;
  kind: Kind;
  body: string;
  pagePath: string;
  device: string;
  appVersion: string;
  replyOk: boolean;
  status: Status;
  coachNote: string | null;
  themes: string[];
  githubIssue: number | null;
  createdAt: string;
  resolvedAt: string | null;
  /** When the one automatic closing email went out. Null if it hasn't, or she said not to email. */
  resolutionEmailedAt: string | null;
};

/** The state in plain words, as the coach sees it (never colour alone: the word always shows). */
export function coachState(f: Pick<Feedback, 'status' | 'kind'>): { label: string; tone: 'wait' | 'good' | 'quiet' } {
  switch (f.status) {
    case 'new':
    case 'triaged':
      return { label: 'Sent', tone: 'wait' };
    case 'planned':
      return { label: 'Planned', tone: 'wait' };
    case 'done':
      return { label: f.kind === 'broken' ? 'Fixed' : 'Done', tone: 'good' };
    case 'answered':
      return { label: 'Answered', tone: 'good' };
    case 'declined':
      return { label: 'Not this time', tone: 'quiet' };
  }
}

/** "iPhone · Safari · installed app" from a user agent, kept short and free of anything identifying. */
export function describeDevice(ua: string, standalone: boolean): string {
  const os = /iPhone|iPad/.test(ua) ? 'iPhone' : /Android/.test(ua) ? 'Android' : /Macintosh/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : /Linux/.test(ua) ? 'Linux' : 'Device';
  const browser = /Edg\//.test(ua) ? 'Edge' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\/|CriOS\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Browser';
  return [os, browser, standalone ? 'installed app' : null].filter(Boolean).join(' · ');
}

export const statusUpdate = z.object({
  id: z.string().uuid(),
  status: z.enum(STATUSES),
  note: z.string().trim().max(1000).nullable(),
});
export type StatusUpdate = z.infer<typeof statusUpdate>;

/** A short title for lists: the first sentence, or the first 90 characters. */
export function titleOf(body: string): string {
  const one = body.replace(/\s+/g, ' ').trim();
  const end = one.search(/[.!?](\s|$)/);
  const s = end > 8 && end < 120 ? one.slice(0, end) : one;
  return s.length > 90 ? `${s.slice(0, 87).trimEnd()}…` : s;
}

/** The filter chips on the inbox. */
export const FILTERS = ['all', 'new', 'broken', 'idea', 'confusing', 'reply', 'github'] as const;
export type FilterId = (typeof FILTERS)[number];
export function matches(f: Feedback, id: FilterId): boolean {
  switch (id) {
    case 'all': return true;
    case 'new': return f.status === 'new';
    case 'broken':
    case 'idea':
    case 'confusing': return f.kind === id;
    // Waiting on Brett to answer: she's OK to be emailed and it isn't closed.
    case 'reply': return f.replyOk && !isFinal(f.status);
    case 'github': return f.githubIssue !== null;
  }
}

/** When an item closed: a final status keeps the date it already had (editing the note doesn't move it); going back to open clears it. */
export function nextResolvedAt(status: Status, previous: string | null, now: string): string | null {
  return isFinal(status) ? (previous ?? now) : null;
}

export const issueInput = z.object({
  id: z.string().uuid(),
  title: z.string().trim().min(5, 'Give the ticket a title.').max(120),
  summary: z.string().trim().max(2000),
  includePage: z.boolean(),
  includeDevice: z.boolean(),
  includeWords: z.boolean(),
});
export type IssueInput = z.infer<typeof issueInput>;

export const MAIL_KINDS = ['reply', 'resolution'] as const;
export const MAIL_VIA = ['firstpass', 'mail-app', 'copy'] as const;
export type MailEntry = { id: string; kind: (typeof MAIL_KINDS)[number]; via: (typeof MAIL_VIA)[number]; subject: string; createdAt: string };

/** What Brett writes to a coach from an item. Plain text; the email wraps it. */
export const replyInput = z.object({
  id: z.string().uuid(),
  subject: z.string().trim().min(1, 'Add a subject.').max(200).regex(/^[^\r\n]+$/, 'Keep the subject on one line.'),
  body: z.string().trim().min(1, 'Write a message.').max(5000, 'Keep it under 5000 characters.'),
});
export type ReplyInput = z.infer<typeof replyInput>;
export const mailLogInput = z.object({ id: z.string().uuid(), via: z.enum(['mail-app', 'copy']), subject: z.string().trim().min(1).max(200).regex(/^[^\r\n]+$/) });
