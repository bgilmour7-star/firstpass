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
