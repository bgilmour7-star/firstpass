import raw from '../../../content/skills/library.json';
import { libraryFile, libraryProblems, type Skill, type SkillLibrary, type Topic } from './schema';

/** The skill library, validated once on load. `npm run check` fails if the file breaks the rules. */
export const library: SkillLibrary = libraryFile.parse(raw);

export const topicById = new Map<string, Topic>(library.topics.map((t) => [t.id, t]));
export const skillById = new Map<string, Skill>(library.skills.map((s) => [s.id, s]));

/** The scored area a skill or topic rolls up to. Scoring, goals and ice time all key on this. */
export function areaOf(id: string): Topic['area'] | null {
  const t = topicById.get(id) ?? topicById.get(skillById.get(id)?.topic ?? '');
  return t?.area ?? null;
}

export { libraryProblems };
