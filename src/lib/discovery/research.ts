import { funnelOf, type Funnel } from '@/lib/conversions/summary';
import { vanDay } from '@/lib/site/summary';
import type { CallStatus, Note, Person, SurveyResponse } from './schema';

// What the Research tabs show (decision 0027, mock "Research" boards). Pure, so it's tested.
// People are counted once, whatever number of answers they sent.

export const RESEARCH_STEPS = ['Asked', 'Answered', 'Wants a call', 'Call booked', 'Call done'] as const;

const people = (rs: SurveyResponse[]) => new Set(rs.map((r) => r.personId));

/** Asked → answered → wants a call → booked → done, counted by person. */
export function answersFunnel(all: Person[], responses: SurveyResponse[]): Funnel {
  const answered = people(responses);
  const wants = people(responses.filter((r) => r.wantsCall));
  const booked = people(responses.filter((r) => r.wantsCall && (r.callStatus === 'booked' || r.callStatus === 'done')));
  const done = people(responses.filter((r) => r.wantsCall && r.callStatus === 'done'));
  const asked = Math.max(all.length, answered.size);
  return funnelOf(RESEARCH_STEPS, [asked, answered.size, wants.size, booked.size, done.size]);
}

/** Answers per day, from..to (days in America/Vancouver). */
export function answerDays(responses: SurveyResponse[], from: string, to: string) {
  const by = new Map<string, number>();
  for (const r of responses) {
    const d = vanDay(r.createdAt);
    by.set(d, (by.get(d) ?? 0) + 1);
  }
  const out: { day: string; count: number }[] = [];
  for (let t = Date.parse(`${from}T12:00:00Z`); t <= Date.parse(`${to}T12:00:00Z`); t += 86_400_000) {
    const day = new Date(t).toISOString().slice(0, 10);
    out.push({ day, count: by.get(day) ?? 0 });
  }
  return out;
}

export type ThemeRow = { label: string; n: number; isNew: boolean; evidence: { id: string; text: string; code: string | null; day: string }[] };

/** Themes most-used first. “New” = first used in the last 7 days. Evidence = up to 3 answers or notes. */
export function rankThemes(responses: SurveyResponse[], notes: Note[], byId: Map<string, Person>, now: Date): ThemeRow[] {
  const cutoff = vanDay(new Date(now.getTime() - 6 * 86_400_000)); // Vancouver days, like the rest of the page
  type Item = { id: string; text: string; personId: string; at: string; themes: string[] };
  const items: Item[] = [
    ...responses.map((r) => ({ id: r.id, text: r.hardestPart ?? r.wantsHelp ?? r.extra.missing ?? '', personId: r.personId, at: r.createdAt, themes: r.themes })),
    ...notes.map((n) => ({ id: n.id, text: n.body, personId: n.personId, at: n.createdAt, themes: n.themes })),
  ];
  const m = new Map<string, Item[]>();
  for (const it of items) for (const t of it.themes) m.set(t, [...(m.get(t) ?? []), it]);
  return [...m.entries()]
    .map(([label, list]) => {
      const newest = [...list].sort((a, b) => b.at.localeCompare(a.at));
      const first = vanDay(newest[newest.length - 1].at);
      return {
        label,
        n: list.length,
        isNew: first >= cutoff,
        evidence: newest.filter((i) => i.text).slice(0, 3).map((i) => ({ id: i.id, text: i.text, code: byId.get(i.personId)?.code ?? null, day: vanDay(i.at) })),
      };
    })
    .sort((a, b) => b.n - a.n || a.label.localeCompare(b.label));
}

export type CallColumn = { status: Exclude<CallStatus, 'none'>; label: string; rows: SurveyResponse[] };

/** People who asked for a call, in To book / Booked / Done, oldest ask first. Plus gift cards. */
export function callBoard(responses: SurveyResponse[]) {
  // Read-only rows (the U11+ screen) can't be marked here, so they stay off the board.
  const wants = responses.filter((r) => r.wantsCall && !r.readOnly && r.callStatus !== 'none').sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const col = (status: CallColumn['status'], label: string): CallColumn => ({ status, label, rows: wants.filter((r) => r.callStatus === status) });
  return {
    columns: [col('to_book', 'To book'), col('booked', 'Booked'), col('done', 'Done')],
    cards: {
      owed: responses.filter((r) => r.giftCard === 'owed').length,
      sent: responses.filter((r) => r.giftCard === 'sent').length,
    },
  };
}
