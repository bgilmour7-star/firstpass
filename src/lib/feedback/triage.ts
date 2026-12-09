import { z } from 'zod';

// What the morning run may write for one feedback item (decision 0067): a few theme words, a one-line note for
// Brett, and a drafted reply. Checked in the CLI and here, so a bad write fails loudly instead of landing.
export const THEME = /^[a-z][a-z0-9]*(?: [a-z0-9]+){0,3}$/;
export const MAX_THEMES = 4;

/** Lower-cased, single-spaced, deduplicated, and only the ones that look like a theme. */
export function cleanThemes(raw: readonly string[]): string[] {
  const out: string[] = [];
  for (const t of raw) {
    const s = t.toLowerCase().replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim();
    if (s.length <= 40 && THEME.test(s) && !out.includes(s)) out.push(s);
  }
  return out.slice(0, MAX_THEMES);
}

export const triageInput = z.object({
  id: z.string().uuid(),
  themes: z.array(z.string()).max(30).transform(cleanThemes),
  note: z.string().trim().max(300).nullish().transform((s) => s || null),
  draft: z.string().trim().max(2000).nullish().transform((s) => s || null),
});
export type TriageInput = z.infer<typeof triageInput>;

export type Triage = { note: string | null; draftReply: string | null; triagedAt: string };

/** A draft that could be sent as is: no placeholders left in it and no promise of a date. */
export function draftProblems(draft: string): string[] {
  const p: string[] = [];
  if (/\[[^\]]{1,40}\]|\{[^}]{1,40}\}|<[^>]{1,40}>|TODO|XXX/.test(draft)) p.push('has a placeholder left in it');
  if (/\b(by|before) (monday|tuesday|wednesday|thursday|friday|saturday|sunday|tomorrow|the weekend|end of (the )?(day|week))\b|\b(this|next) (week|release|sprint|update)\b|\b(soon|tonight|tomorrow|shortly)\b|\b(in|within) (a few|the next|\d+) (days?|hours?|weeks?)\b/i.test(draft)) p.push('promises a date');
  if (/https?:\/\//i.test(draft)) p.push('has a link');
  return p;
}
