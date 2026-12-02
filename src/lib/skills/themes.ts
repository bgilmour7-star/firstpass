import { z } from 'zod';
import raw from '../../../content/skills/themes.json';
import { library, topicById } from './library';

// Themes and phases (decision 0059, build plan 16.2): the season spine as content. A phase is a name and
// two or three themes, played in order; a theme is a name, one topic and a plain line of what it teaches.
// Ids are opaque and permanent like the library's ("th_" and "ph_" plus six characters): teams will store
// their position by id. Names and wording are drafts until a coach has seen them.

const themeId = z.string().regex(/^th_[a-z0-9]{6}$/, 'theme ids look like th_x7k2mq');
const phaseId = z.string().regex(/^ph_[a-z0-9]{6}$/, 'phase ids look like ph_x7k2mq');

export const phaseSchema = z.object({ id: phaseId, name: z.string().min(1) });
export const themeSchema = z.object({
  id: themeId,
  phase: phaseId,
  topic: z.string().regex(/^tp_[a-z0-9]{6}$/),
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
export type Phase = z.infer<typeof phaseSchema>;
export type Theme = z.infer<typeof themeSchema>;
export type ThemesFile = z.infer<typeof themesFile>;

/** Rules the schema can't say alone. Plain words; empty means valid. */
export function themeProblems(f: ThemesFile, topics: ReadonlySet<string> = new Set(library.topics.map((t) => t.id))): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const x of [...f.phases, ...f.themes]) {
    if (seen.has(x.id)) out.push(`Duplicate id: ${x.id}`);
    seen.add(x.id);
  }
  const phases = new Set(f.phases.map((p) => p.id));
  for (const t of f.themes) {
    if (!topics.has(t.topic)) out.push(`Theme "${t.name}" points at unknown topic ${t.topic}`);
    if (!phases.has(t.phase)) out.push(`Theme "${t.name}" points at unknown phase ${t.phase}`);
  }
  for (const p of f.phases) {
    const n = f.themes.filter((t) => t.phase === p.id).length;
    if (n < 2 || n > 3) out.push(`Phase "${p.name}" has ${n} themes; it needs 2 or 3`);
  }
  return out;
}

export const themes: ThemesFile = themesFile.parse(raw);
export const themeById = new Map(themes.themes.map((t) => [t.id, t]));
export const phaseById = new Map(themes.phases.map((p) => [p.id, p]));
/** The season in order: each phase with its themes, in file order. */
export const spine = themes.phases.map((p) => ({ ...p, themes: themes.themes.filter((t) => t.phase === p.id) }));
export const topicNameOf = (t: Theme) => topicById.get(t.topic)?.name ?? '';
