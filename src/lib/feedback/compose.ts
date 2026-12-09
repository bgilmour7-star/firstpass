import { KIND_LABEL, titleOf, type Feedback } from './schema';

// The message Brett starts from when he emails a coach about an item (decision 0067). A template sets the opening,
// the add-ons are lines he can turn on, and everything stays editable. Nothing here mentions a child.

export const TEMPLATES = ['looking', 'fixed', 'detail', 'no'] as const;
export type TemplateId = (typeof TEMPLATES)[number];
export const TEMPLATE_LABEL: Record<TemplateId, string> = { looking: 'Thanks, looking into it', fixed: 'Fixed', detail: 'Need more detail', no: 'Not this time' };

export const ADDONS = ['words', 'page', 'ticket', 'phone'] as const;
export type AddonId = (typeof ADDONS)[number];
export const ADDON_LABEL: Record<AddonId, string> = { words: 'Her words', page: 'Page and practice', ticket: 'Ticket number', phone: 'Phone and build' };

type Item = Pick<Feedback, 'kind' | 'body' | 'pagePath' | 'device' | 'appVersion' | 'githubIssue' | 'createdAt'>;

const day = (iso: string) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Vancouver', month: 'short', day: 'numeric' }).format(new Date(iso));

/** Cuts at a word, not mid-word, and says so with an ellipsis. */
const shorten = (s: string, n: number) => (s.length <= n ? s : `${s.slice(0, n).replace(/\s+\S*$/, '').trimEnd()}…`);

export function subjectFor(t: TemplateId, item: Item): string {
  const topic = shorten(titleOf(item.body), 60);
  if (t === 'fixed') return `Fixed: ${topic}`;
  if (t === 'no') return `About your ${KIND_LABEL[item.kind].toLowerCase()} feedback`;
  return `About your feedback: ${topic}`;
}

const OPENING: Record<TemplateId, string> = {
  looking: 'Thanks for flagging this.',
  fixed: 'Good news: this is fixed. It’s in the app now, so refresh once if you don’t see it.',
  detail: 'Thanks for sending this. I want to get it right, and I need a bit more detail.',
  no: 'Thanks for sending this. I’ve thought it over, and it won’t go in this time.',
};
const CLOSING: Record<TemplateId, string> = {
  looking: 'I’ll write again when it’s sorted.',
  fixed: 'Thanks for telling me.',
  detail: 'Could you tell me what you were doing just before it happened?',
  no: 'It’s a useful thing to hear, and I’ve kept it for later.',
};

/** Her page without ids, as she'd know it ("the practice page"), never a path with a code in it. */
export function pageWords(path: string): string {
  const seg = path.split(/[?#]/)[0].split('/').filter(Boolean)[0] ?? '';
  const names: Record<string, string> = { plans: 'a practice plan', drills: 'the drill library', progress: 'Progress', today: 'Today', team: 'your team page', feedback: 'Your feedback', account: 'your account' };
  return names[seg] ?? 'the home screen';
}

/** The message body. firstName null starts with a plain "Hi,". */
export function draftMessage(t: TemplateId, adds: readonly AddonId[], item: Item, firstName: string | null): string {
  const on = (a: AddonId) => adds.includes(a);
  const out: string[] = [firstName ? `Hi ${firstName},` : 'Hi,', OPENING[t]];
  if (on('words')) out.push(`You wrote: “${item.body.length > 300 ? `${item.body.slice(0, 297).trimEnd()}…` : item.body}”`);
  const where = on('page') ? `I can see it on ${pageWords(item.pagePath)}, sent ${day(item.createdAt)}.` : '';
  const phone = on('phone') && (item.device || item.appVersion) ? `It came from ${[item.device, item.appVersion && `build ${item.appVersion}`].filter(Boolean).join(', ')}.` : '';
  const ticket = on('ticket') && item.githubIssue ? `I’ve logged it as ticket #${item.githubIssue}.` : '';
  const facts = [where, phone, ticket].filter(Boolean).join(' ');
  if (facts) out.push(facts);
  out.push(CLOSING[t], 'Brett');
  return out.join('\n\n');
}
