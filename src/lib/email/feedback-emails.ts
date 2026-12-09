import { esc, shell, type Email } from './layout';
import { titleOf } from '../feedback/schema';

// Emails about coach feedback (decision 0067). Two: Brett's own message to a coach (plain words in the Firstpass
// frame), and the one automatic email when an item is closed. Neither carries a child's name or the coach's team.

const quote = (s: string) => (s.length > 120 ? `${s.slice(0, 117).trimEnd()}…` : s);
const para = (s: string) => esc(s).replace(/\n/g, '<br>');

export type ReplyInput = { firstName: string | null; subject: string; text: string };

/** Brett's message, sent from Firstpass. The text is what he wrote; the frame adds the logo and why she got it. */
export function feedbackReplyEmail(i: ReplyInput): Email {
  const blocks = i.text.trim().split(/\n{2,}/).filter(Boolean);
  const html = shell({
    preheader: quote(blocks[0] ?? i.subject),
    paragraphs: blocks.map(para),
    footer: ['You get this because you sent feedback from Firstpass. Reply to this email to answer Brett.'],
  });
  return { subject: i.subject, html, text: `${i.text.trim()}\n\n--\nYou get this because you sent feedback from Firstpass. Reply to answer Brett.` };
}

export type ResolutionInput = {
  firstName: string | null;
  status: 'done' | 'answered' | 'declined';
  kind: 'broken' | 'idea' | 'confusing';
  /** What she wrote, so she knows which item this is. Only a short piece of it is quoted. */
  body: string;
  /** "Dec 8", in Vancouver time. */
  sentOn: string;
  note: string | null;
  ticket: number | null;
  url: string;
};

const SUBJECT = { done: 'Done', answered: 'Answered', declined: 'About your feedback' } as const;

export function resolutionEmail(i: ResolutionInput): Email {
  const hi = i.firstName ? `Hi ${i.firstName},` : 'Hi,';
  const what = quote(titleOf(i.body));
  const lead =
    i.status === 'done'
      ? i.kind === 'broken'
        ? `The problem you reported on ${i.sentOn} is fixed. It’s in the app now; refresh once if you don’t see it.`
        : i.kind === 'idea'
          ? `The idea you sent on ${i.sentOn} is in the app now. Refresh once if you don’t see it.`
          : `What you flagged as confusing on ${i.sentOn} has been changed. Refresh once if you don’t see it.`
      : i.status === 'answered'
        ? `Here’s an answer to what you sent on ${i.sentOn}.`
        : `Thanks for what you sent on ${i.sentOn}. It won’t go in this time.`;
  const subject = `${SUBJECT[i.status]}: ${what}`.slice(0, 120);
  const note = i.note?.trim() ? `Note from Brett: ${i.note.trim()}` : null;
  const paras = [esc(hi), esc(lead), `<span style="color:#4A5C61;">You wrote: “${esc(what)}”</span>`, ...(note ? [para(note)] : [])];
  const html = shell({
    preheader: i.status === 'done' ? 'It’s in the app now.' : i.status === 'answered' ? 'Brett answered what you sent.' : 'Thanks for telling us.',
    heading: SUBJECT[i.status] === 'About your feedback' ? 'About your feedback' : `${SUBJECT[i.status]}: your feedback`,
    paragraphs: paras,
    button: { label: 'See your feedback', url: esc(i.url) },
    note: i.ticket ? esc(`Ticket #${i.ticket}`) : undefined,
    footer: ['You get this once, when we close something you sent from Firstpass.'],
  });
  const text = [subject, '', hi, '', lead, '', `You wrote: “${what}”`, ...(note ? ['', note] : []), '', i.url, ...(i.ticket ? ['', `Ticket #${i.ticket}`] : [])].join('\n');
  return { subject, html, text };
}
