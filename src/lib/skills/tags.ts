import type { Drill } from '../drills/schema';
import { skillById, topicById } from './library';

/**
 * Checks a drill's topic and skill tags against the library. `errors` fail validation (an id that
 * isn't in the library, a tag twice). `warnings` don't: a topic whose area isn't in the drill's focus,
 * or a Main tag with no matching Main focus area. `focus` stays the source for scoring and time.
 */
export function tagProblems(d: Pick<Drill, 'topics' | 'skills' | 'focus'>): { errors: string[]; warnings: string[] } {
  const errors: string[] = [];
  const warnings: string[] = [];
  const areas = new Map(d.focus.map((f) => [f.attribute as string, f.level]));
  const seen = new Set<string>();
  for (const t of d.topics) {
    const topic = topicById.get(t.topic);
    if (!topic) errors.push(`Unknown topic ${t.topic}`);
    if (seen.has(t.topic)) errors.push(`Topic ${t.topic} tagged twice`);
    seen.add(t.topic);
    if (topic && !areas.has(topic.area)) warnings.push(`Topic "${topic.name}" is in ${topic.area}, which isn't in this drill's focus`);
    if (topic && t.level === 2 && areas.has(topic.area) && areas.get(topic.area) !== 2) warnings.push(`Topic "${topic.name}" is Main but ${topic.area} is only Some in the focus`);
  }
  const seenSkill = new Set<string>();
  for (const s of d.skills) {
    const skill = skillById.get(s.skill);
    if (!skill) errors.push(`Unknown skill ${s.skill}`);
    if (seenSkill.has(s.skill)) errors.push(`Skill ${s.skill} tagged twice`);
    seenSkill.add(s.skill);
    if (skill && !d.topics.some((t) => t.topic === skill.topic)) warnings.push(`Skill "${skill.name}" has no matching topic tag`);
  }
  return { errors, warnings };
}
