import { z } from 'zod';
import { FOCUS_ATTRIBUTES } from '../drills/schema';

// The skill library (decision 0058): area → topic → skill. Areas are the six scored attributes.
// "Topic" is the middle tier in code and copy; "skill group" already means Sharks, Bears and Eagles.
// Ids are stable slugs stored in plans and check-ins: rename the label, never the id.

const id = z.string().regex(/^[a-z0-9]+(\.[a-z0-9-]+)+$/, 'ids are lowercase dotted slugs');

export const topicSchema = z.object({ id, area: z.enum(FOCUS_ATTRIBUTES), name: z.string().min(1) });
export const skillSchema = z.object({
  id,
  topic: id,
  name: z.string().min(1),
  /** The U7 progress level where it first shows. Missing: not placed yet. */
  u7Level: z.number().int().min(1).max(5).optional(),
});
export const libraryFile = z.object({
  version: z.literal(1),
  areas: z.array(z.enum(FOCUS_ATTRIBUTES)),
  topics: z.array(topicSchema).min(1),
  skills: z.array(skillSchema).min(1),
});
export type Topic = z.infer<typeof topicSchema>;
export type Skill = z.infer<typeof skillSchema>;
export type SkillLibrary = z.infer<typeof libraryFile>;

/** Rules the schema can't say alone. Returns problems in plain words; empty means valid. */
export function libraryProblems(lib: SkillLibrary): string[] {
  const out: string[] = [];
  const dupes = (ids: string[], what: string) => {
    const seen = new Set<string>();
    for (const x of ids) {
      if (seen.has(x)) out.push(`Duplicate ${what} id: ${x}`);
      seen.add(x);
    }
  };
  dupes(lib.topics.map((t) => t.id), 'topic');
  dupes(lib.skills.map((s) => s.id), 'skill');
  if (lib.areas.join('|') !== FOCUS_ATTRIBUTES.join('|')) out.push('areas must be exactly the six scored areas, in order');
  const topics = new Map(lib.topics.map((t) => [t.id, t]));
  for (const s of lib.skills) if (!topics.has(s.topic)) out.push(`Skill ${s.id} points at unknown topic ${s.topic}`);
  for (const s of lib.skills) if (!s.id.startsWith(`${s.topic}.`)) out.push(`Skill ${s.id} should start with its topic id ${s.topic}`);
  for (const t of lib.topics) if (!lib.skills.some((s) => s.topic === t.id)) out.push(`Topic ${t.id} has no skills`);
  for (const a of lib.areas) if (!lib.topics.some((t) => t.area === a)) out.push(`Area ${a} has no topics`);
  return out;
}
