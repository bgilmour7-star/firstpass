import { z } from 'zod';
import raw from '../../../content/skills/themes.json';
import { library, skillById, topicById } from './library';

// Themes and phases (decision 0059, build plan 16.2): the season spine as content. A phase is a name and
// two or three themes, played in order; a theme is a name, one topic and a plain line of what it teaches.
// Ids are opaque and permanent like the library's ("th_" and "ph_" plus six characters): teams will store
// their position by id. Names and wording are drafts until a coach has seen them.

const themeId = z.string().regex(/^th_[a-z0-9]{6}$/, 'theme ids look like th_x7k2mq');
const skillId = z.string().regex(/^sk_[a-z0-9]{6}$/);
const phaseId = z.string().regex(/^ph_[a-z0-9]{6}$/, 'phase ids look like ph_x7k2mq');

export const phaseSchema = z.object({ id: phaseId, name: z.string().min(1) });
export const themeSchema = z.object({
  id: themeId,
  phase: phaseId,
  /** The skills it teaches, from the library. A skill belongs to one theme per age group. */
  skills: z.array(skillId).min(1),
  name: z.string().min(1).max(40),
  /** A plain line of the skills it teaches, shown under the name like a drill's plain name. */
  teaches: z.string().min(1),
});
export const themesFile = z.object({
  version: z.literal(1),
  /** True until a coach has seen the phase and theme names. */
  draft: z.boolean(),
  phases: z.array(phaseSchema).min(1),
  themes: z.array(themeSchema).min(1),
});
/**
 * What an admin can save while still working: any number of phases and themes, a theme with no topic yet or
 * no wording yet. `themeProblems` says what is still wrong, and Publish needs it to say nothing.
 */
export const themesDraftFile = z.object({
  version: z.literal(1),
  draft: z.boolean(),
  phases: z.array(z.object({ id: phaseId, name: z.string().max(40) })).max(20),
  themes: z.array(z.object({ id: themeId, phase: phaseId, skills: z.array(skillId).max(40), name: z.string().max(40), teaches: z.string().max(300) })).max(80),
});
export type Phase = z.infer<typeof phaseSchema>;
export type Theme = z.infer<typeof themeSchema>;
export type ThemesFile = z.infer<typeof themesFile>;
export type ThemesDraft = z.infer<typeof themesDraftFile>;
/** A set with nothing in it yet: where an age group with no themes starts. */
export const emptyThemes = (): ThemesDraft => ({ version: 1, draft: true, phases: [], themes: [] });

/** Rules the schema can't say alone. Plain words; empty means it can be published. */
export function themeProblems(f: ThemesDraft, skills: ReadonlySet<string> = new Set(library.skills.map((x) => x.id))): string[] {
  const out: string[] = [];
  if (f.phases.length === 0) out.push('Add at least one phase.');
  const seen = new Set<string>();
  for (const x of [...f.phases, ...f.themes]) {
    if (seen.has(x.id)) out.push(`Duplicate id: ${x.id}`);
    seen.add(x.id);
  }
  const phases = new Set(f.phases.map((p) => p.id));
  for (const p of f.phases) if (!p.name.trim()) out.push('A phase has no name.');
  for (const t of f.themes) {
    const label = t.name.trim() ? `Theme "${t.name}"` : 'A theme with no name';
    if (!t.name.trim()) out.push('A theme has no name.');
    if (!t.teaches.trim()) out.push(`${label} needs a line about what it teaches.`);
    if (t.skills.length === 0) out.push(`${label} needs at least one skill.`);
    for (const k of t.skills) if (!skills.has(k)) out.push(`${label} points at unknown skill ${k}`);
    if (!phases.has(t.phase)) out.push(`${label} points at unknown phase ${t.phase}`);
  }
  const owner = new Map<string, string>();
  for (const t of f.themes)
    for (const k of t.skills) {
      const other = owner.get(k);
      if (other && other !== t.id) out.push(`"${skillById.get(k)?.name ?? k}" is in more than one theme. A skill belongs to one theme.`);
      owner.set(k, t.id);
    }
  for (const p of f.phases) {
    const n = f.themes.filter((t) => t.phase === p.id).length;
    if (n < 2 || n > 3) out.push(`Phase "${p.name || 'with no name'}" has ${n} themes; it needs 2 or 3`);
  }
  return out;
}

/** The repo's U7 set, in order. The seed until an admin first publishes. */
export const spineOf = <T extends ThemesDraft>(f: T) => f.phases.map((p) => ({ ...p, themes: f.themes.filter((t) => t.phase === p.id) }));

/** content/skills/themes.json: the U7 set, and what the app uses until an admin first publishes one. */
export const themes: ThemesFile = themesFile.parse(raw);
export const themeById = new Map(themes.themes.map((t) => [t.id, t]));
export const phaseById = new Map(themes.phases.map((p) => [p.id, p]));
/** The repo's U7 set, in order. The seed until an admin first publishes. */
export const spine = spineOf(themes);
/** The topics a theme's skills sit in, in library order (a theme can span several). */
export const topicNamesOf = (t: { skills: string[] }) => [...new Set(t.skills.map((k) => topicById.get(skillById.get(k)?.topic ?? '')?.name).filter((x): x is string => Boolean(x)))];
