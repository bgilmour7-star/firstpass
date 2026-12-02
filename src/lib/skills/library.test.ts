import { describe, expect, it } from 'vitest';
import { FOCUS_ATTRIBUTES } from '../drills/schema';
import { areaOf, library, skillById, topicById } from './library';
import { libraryProblems, type SkillLibrary } from './schema';

const copy = (): SkillLibrary => JSON.parse(JSON.stringify(library));

describe('skill library', () => {
  it('loads 13 topics and 44 skills with no problems', () => {
    expect(library.topics).toHaveLength(13);
    expect(library.skills).toHaveLength(44);
    expect(libraryProblems(library)).toEqual([]);
  });

  it('every skill has exactly one topic and every topic exactly one area', () => {
    for (const s of library.skills) expect(topicById.has(s.topic)).toBe(true);
    for (const t of library.topics) expect(FOCUS_ATTRIBUTES).toContain(t.area);
  });

  it('rolls a skill up to its area', () => {
    const byName = (n: string) => library.skills.find((s) => s.name === n)!;
    expect(areaOf(byName('Snowplow stop').id)).toBe('Skating');
    expect(areaOf(byName('Passing while moving').topic)).toBe('Passing');
    expect(areaOf('nope')).toBeNull();
    expect(skillById.get(byName('Forehand sweep shot').id)?.u7Level).toBe(3);
  });

  it('ids are opaque: they carry no name or hierarchy, so either can change', () => {
    for (const x of [...library.topics, ...library.skills]) expect(x.id).toMatch(/^(tp|sk)_[a-z0-9]{6}$/);
    const moved = copy();
    moved.skills[0].topic = moved.topics[1].id; // a skill can move topics without its id changing
    expect(libraryProblems(moved)).toEqual([]);
  });

  it('catches the rules', () => {
    const dupe = copy();
    dupe.skills.push({ ...dupe.skills[0] });
    expect(libraryProblems(dupe).join()).toMatch(/Duplicate skill id/);

    const orphan = copy();
    orphan.skills[0].topic = 'tp_nope00';
    expect(libraryProblems(orphan).join()).toMatch(/unknown topic/);

    const bareTopic = copy();
    bareTopic.topics.push({ id: 'tp_empty0', area: 'Skating', name: 'Empty' });
    expect(libraryProblems(bareTopic).join()).toMatch(/has no skills/);

    const areas = copy();
    areas.areas = areas.areas.slice(1);
    expect(libraryProblems(areas).join()).toMatch(/six scored areas/);
  });
});
