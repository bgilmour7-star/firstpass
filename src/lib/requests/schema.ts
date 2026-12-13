import { z } from 'zod';
import { FOCUS_ATTRIBUTES, PARTS, drillSchema, type Drill } from '../drills/schema';
import { VIDEO_ID, classifyLink } from '../videos';

// A coach's request for a new drill, or a suggested change to one (decision 0018).
// Claude drafts it once a day; an admin reviews; the coach hears the outcome.

export const REQUEST_KINDS = ['new', 'change'] as const;
export const REQUEST_STATES = ['sent', 'drafted', 'accepted', 'declined'] as const;
export const SHAPES = ['basic', 'stations', 'rotation', 'unsure'] as const;
export const SHAPE_LABEL: Record<(typeof SHAPES)[number], string> = { basic: 'Together', stations: 'Squads', rotation: 'Rotate', unsure: 'Not sure' };
export const OPEN_LIMIT = 5;

export const answersSchema = z.object({
  part: z.enum(PARTS).optional(),
  shape: z.enum(SHAPES).optional(),
  focus: z.array(z.enum(FOCUS_ATTRIBUTES)).max(2).default([]),
  minutes: z.number().int().min(2).max(30).optional(),
});
export type Answers = z.infer<typeof answersSchema>;

export const MAX_LINKS = 5;

/** A link on a request (decision 0069): a video or a page. Stored as a classified object. */
export const requestLinkSchema = z.object({
  url: z.string().max(500).refine((u) => classifyLink(u) !== null),
  kind: z.enum(['video', 'page']),
  provider: z.enum(['youtube', 'other']),
  videoId: z.string().regex(VIDEO_ID).optional(),
});
export type RequestLink = z.infer<typeof requestLinkSchema>;

/** What the form sends: up to 5 pasted links. Blank ones are dropped, repeats are merged, each must be full https. */
const links = z
  .array(z.string().trim().max(500))
  .max(MAX_LINKS, `Up to ${MAX_LINKS} links.`)
  .default([])
  .transform((urls, ctx): RequestLink[] => {
    const out: RequestLink[] = [];
    for (const u of urls.filter(Boolean)) {
      const l = classifyLink(u);
      if (!l) {
        ctx.addIssue({ code: 'custom', message: 'Paste a full link, starting with https://' });
        return z.NEVER;
      }
      if (!out.some((o) => o.url === l.url)) out.push(l);
    }
    return out;
  });

/** Read stored links. A row from before `links` existed shows its single `link` instead. */
export function parseLinks(v: unknown, oldLink: string | null): RequestLink[] {
  const good = Array.isArray(v) ? v.flatMap((x) => { const p = requestLinkSchema.safeParse(x); return p.success ? [p.data] : []; }) : [];
  if (good.length > 0 || !oldLink) return good;
  const l = classifyLink(oldLink);
  if (l) return [l];
  // An older request may hold a plain http link; show it as a page link rather than dropping it.
  return /^https?:\/\/\S+$/.test(oldLink) ? [{ url: oldLink, kind: 'page', provider: 'other' }] : [];
}

/** What a coach sends. */
export const requestInput = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('new'), answers: answersSchema, description: z.string().trim().min(10, 'Say a bit more: what do the kids do?').max(2000), links }),
  z.object({ kind: z.literal('change'), drillId: z.string().regex(/^[a-z0-9-]+$/), description: z.string().trim().min(5, 'Say what would make it better.').max(2000) }),
]);
export type RequestInput = z.infer<typeof requestInput>;

export type DrillRequest = {
  id: string;
  kind: (typeof REQUEST_KINDS)[number];
  teamId: string;
  teamName: string | null;
  requestedBy: string | null;
  requesterName: string | null;
  requesterEmail: string | null;
  drillId: string | null;
  answers: Answers;
  description: string;
  /** The first link, kept for older readers. `links` is the full list. */
  link: string | null;
  links: RequestLink[];
  state: (typeof REQUEST_STATES)[number];
  proposed: Drill | null;
  claudeNote: string | null;
  /** An admin's notes sending a drafted change back to Claude, oldest first (decision 0055). */
  feedback: Feedback[];
  reason: string | null;
  createdAt: string;
  draftedAt: string | null;
  decidedAt: string | null;
};

export type Feedback = { text: string; at: string };
export const FEEDBACK_MAX = 1000;
/** At most this many notes on one request (the database checks the same limit). */
export const FEEDBACK_ROUNDS = 20;

/** Parse stored feedback; anything malformed is dropped rather than crashing the page. */
export function parseFeedback(v: unknown): Feedback[] {
  if (!Array.isArray(v)) return [];
  return v.flatMap((f) => (f && typeof f.text === 'string' && typeof f.at === 'string' ? [{ text: f.text, at: f.at }] : []));
}

/** A change sent back to Claude and not yet redrawn. */
export const waitingForRedraw = (r: Pick<DrillRequest, 'state' | 'feedback'>) => r.state === 'sent' && r.feedback.length > 0;

export const isOpen = (r: Pick<DrillRequest, 'state'>) => r.state === 'sent' || r.state === 'drafted';

/** Parse a stored proposal; a broken one is treated as missing rather than crashing the review page. */
export function parseProposed(v: unknown): Drill | null {
  if (!v) return null;
  const p = drillSchema.safeParse(v);
  return p.success ? p.data : null;
}

/** Plain words for where a request is, for the coach who sent it. */
export function stateLine(r: Pick<DrillRequest, 'state' | 'kind' | 'reason'>): string {
  if (r.state === 'sent') return 'Sent · Claude drafts it · then reviewed';
  if (r.state === 'drafted') return 'Drafted · waiting for review';
  if (r.state === 'accepted') return r.kind === 'new' ? 'Live in the library' : 'Changed';
  return `Not this time${r.reason ? `: ${r.reason}` : ''}`;
}
