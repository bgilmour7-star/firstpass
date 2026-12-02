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
    expect(areaOf('skate.stopping.snowplow-stop')).toBe('Skating');
    expect(areaOf('pass.passing')).toBe('Passing');
    expect(areaOf('nope')).toBeNull();
    expect(skillById.get('shoot.shots.forehand-sweep-shot')?.u7Level).toBe(3);
  });

  it('catches the five rules', () => {
    const dupe = copy();
    dupe.skills.push({ ...dupe.skills[0] });
    expect(libraryProblems(dupe).join()).toMatch(/Duplicate skill id/);

    const orphan = copy();
    orphan.skills[0].topic = 'skate.nope';
    expect(libraryProblems(orphan).join()).toMatch(/unknown topic/);

    const bareTopic = copy();
    bareTopic.topics.push({ id: 'skate.empty', area: 'Skating', name: 'Empty' });
    expect(libraryProblems(bareTopic).join()).toMatch(/has no skills/);

    const areas = copy();
    areas.areas = areas.areas.slice(1);
    expect(libraryProblems(areas).join()).toMatch(/six scored areas/);

    const prefix = copy();
    prefix.skills[0].id = 'skate.stopping.x';
    expect(libraryProblems(prefix).join()).toMatch(/should start with its topic/);
  });
});
