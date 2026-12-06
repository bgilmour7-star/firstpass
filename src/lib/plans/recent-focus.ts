import { skillById, topicById } from '../skills/library';

export type PracticeFocus = { topic: string; skill: string | null; label: string; from: string };

/**
 * What the coaches asked to work on at the latest earlier check-in that named a focus, within two weeks of
 * this practice (the scrimmage check-in asks it). It sorts the add-a-drill list; it never changes the plan.
 */
export function recentFocus(practice: { date: string }, earlier: { id: string; date: string; type: string }[], checkins: { practiceId: string; focus?: { topic: string; skill: string | null } | null; savedAt: string }[]): PracticeFocus | null {
  for (const p of earlier) {
    if ((Date.parse(practice.date) - Date.parse(p.date)) / 864e5 > 14) return null;
    const c = checkins.filter((x) => x.practiceId === p.id && x.focus && topicById.has(x.focus.topic)).sort((a, b) => b.savedAt.localeCompare(a.savedAt))[0];
    if (!c?.focus) continue;
    const day = new Date(`${p.date}T12:00:00`).toLocaleDateString('en-CA', { weekday: 'long' });
    const skill = c.focus.skill && skillById.get(c.focus.skill)?.topic === c.focus.topic ? c.focus.skill : null;
    return { topic: c.focus.topic, skill, label: (skill ? skillById.get(skill)?.name : topicById.get(c.focus.topic)?.name) ?? '', from: `${day}’s ${p.type === 'scrimmage' ? 'scrimmage' : 'practice'}` };
  }
  return null;
}
