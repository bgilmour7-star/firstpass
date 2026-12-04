import { z } from 'zod';
import { FOCUS_ATTRIBUTES } from '../drills/schema';

// The skill library (decision 0058): area → topic → skill. Areas are the scored attributes (seven since decision 0062).
// "Topic" is the middle tier in code and copy; "squad" is the team's own groups (Sharks, Bears and Eagles, decision 0064); "skill group" is a topic in coach-facing copy (decision 0063).
// Ids are opaque and permanent: "tp_" or "sk_" plus six random characters, never derived from the name or
// the hierarchy. They are stored in plans and check-ins. Names, wording and even a skill's topic can change;
// the id never does and is never reused. Add new ones with `npm run skills -- id tp|sk`.

const topicId = z.string().regex(/^tp_[a-z0-9]{6}$/, 'topic ids look like tp_x7k2mq');
const skillId = z.string().regex(/^sk_[a-z0-9]{6}$/, 'skill ids look like sk_x7k2mq');

export const topicSchema = z.object({ id: topicId, area: z.enum(FOCUS_ATTRIBUTES), name: z.string().min(1) });
export const skillSchema = z.object({
  id: skillId,
  topic: topicId,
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
  if (lib.areas.join('|') !== FOCUS_ATTRIBUTES.join('|')) out.push('areas must be exactly the scored areas, in order');
  const topics = new Map(lib.topics.map((t) => [t.id, t]));
  for (const s of lib.skills) if (!topics.has(s.topic)) out.push(`Skill ${s.id} points at unknown topic ${s.topic}`);
  for (const t of lib.topics) if (!lib.skills.some((s) => s.topic === t.id)) out.push(`Topic ${t.id} has no skills`);
  for (const a of lib.areas) if (!lib.topics.some((t) => t.area === a)) out.push(`Area ${a} has no topics`);
  return out;
}
