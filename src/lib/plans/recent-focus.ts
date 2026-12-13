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
    return { topic: c.focus.topic, skill, label: (skill ? skillById.get(skill)?.name : topicById.get(c.focus.topic)?.name) ?? '', from: `${day}’s ${p.type === 'game' ? 'game' : p.type === 'scrimmage' ? 'scrimmage' : 'practice'}` };
  }
  return null;
}

/**
 * Which drills already in the plan work on what the coaches asked for: the exact skill when they named one,
 * otherwise anything tagged with the topic. Names come back in plan order, once each.
 */
export function focusCoverage(
  focus: { topic: string; skill: string | null },
  planDrillIds: string[],
  byId: Map<string, { funName: string; topics?: { topic: string }[]; skills?: { skill: string }[] }>,
): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const id of planDrillIds) {
    if (seen.has(id)) continue;
    seen.add(id);
    const d = byId.get(id);
    if (!d) continue;
    const hit = focus.skill ? (d.skills ?? []).some((x) => x.skill === focus.skill) : (d.topics ?? []).some((x) => x.topic === focus.topic) || (d.skills ?? []).some((x) => skillById.get(x.skill)?.topic === focus.topic);
    if (hit) out.push(d.funName);
  }
  return out;
}
