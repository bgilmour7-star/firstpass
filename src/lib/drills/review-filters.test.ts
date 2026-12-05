import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { activeKeys, countWith, filtersToQuery, matchesFilters, mostHidden, parseFilters, withFilter } from './review-filters';
import { cardTags, facetsOf, sourceGroup, withOpenRequests } from './facets';
import { drillSchema, type Drill } from './schema';
import { library } from '@/lib/skills/library';

// One real drill as a base; every case sets the tags it needs, so editing drills never breaks these tests.
const base: Drill = drillSchema.parse(JSON.parse(fs.readFileSync('content/drills/u9-the-circuit.json', 'utf8')));
const area = (name: string) => library.topics.filter((t) => t.area === name);
const skating = area('Skating');
const checking = area('Checking')[0];
const edge = skating[0];
const skillOf = (topic: string) => library.skills.find((k) => k.topic === topic)!;

const skater: Drill = { ...base, ageGroups: ['U7'], focus: [{ attribute: 'Skating', level: 2, why: '' }, { attribute: 'Shooting', level: 1, why: '' }], topics: [{ topic: edge.id, level: 2 }], skills: [] };
const checker: Drill = { ...base, ageGroups: ['U9'], focus: [{ attribute: 'Game sense', level: 2, why: '' }], topics: [{ topic: checking.id, level: 2 }], skills: [{ skill: skillOf(checking.id).id, level: 1 }], effort: undefined };
const a = facetsOf(skater);
const c = facetsOf({ ...skater, id: 'another-skater' });
const b = facetsOf(checker);

describe('facetsOf', () => {
  it('counts an area through focus and through skill group tags, taking the higher level', () => {
    expect(a.area['Skating']).toBe(2);
    expect(a.area['Shooting']).toBe(1);
    // The checker's focus has no Checking, but its Checking tags still count.
    expect(b.area['Checking']).toBe(2);
    expect(b.topic[checking.id]).toBe(2);
    expect(b.skill[skillOf(checking.id).id]).toBe(1);
  });
  it('lists what still needs work', () => {
    expect(a.needs).toContain('no-skills');
    expect(b.needs).toContain('warnings');
    expect(b.needs).toContain('no-effort-format');
    expect(facetsOf({ ...skater, topics: [], skills: [] }).needs).toContain('untagged');
  });
  it('adds a diagram change once, only when requests are open', () => {
    expect(withOpenRequests(a, 0).needs).not.toContain('diagram');
    expect(withOpenRequests(a, 2).needs).toContain('diagram');
    expect(withOpenRequests(withOpenRequests(a, 2), 1).needs.filter((n) => n === 'diagram')).toHaveLength(1);
  });
  it('groups free-text sources', () => {
    expect(sourceGroup('Coach request: Google AI Mode summary')).toBe('Coach request');
    expect(sourceGroup('Hockey Canada U7 Lesson 8 · fun game')).toBe('Hockey Canada U7');
    expect(sourceGroup('Hockey Canada U9 Plan 15')).toBe('Hockey Canada U9');
    expect(sourceGroup('OMHA Coaches Drill Book · Peewee')).toBe('Hockey Canada, older ages');
    expect(sourceGroup('Our Sunday practice')).toBe('Ours and others');
  });
});

describe('filters', () => {
  const items = [a, b];
  it('matches Some or Main, and only Main when asked', () => {
    expect(matchesFilters(a, { area: 'Shooting' })).toBe(true);
    expect(matchesFilters(a, { area: 'Shooting', main: true })).toBe(false);
    expect(matchesFilters(a, { area: 'Skating', main: true })).toBe(true);
  });
  it('combines filters', () => {
    expect(matchesFilters(b, { area: 'Checking', age: 'U9' })).toBe(true);
    expect(matchesFilters(b, { area: 'Checking', age: 'U7' })).toBe(false);
  });
  it('counts what an option would leave, with the other filters on', () => {
    expect(countWith(items, {}, 'area', 'Checking')).toBe(1);
    expect(countWith(items, { area: 'Checking' }, 'area', 'Skating')).toBe(1);
    expect(countWith(items, { area: 'Checking' }, 'area', '')).toBe(2);
  });
  it('counts a new area without the group or skill it would drop', () => {
    const g = { area: 'Skating', group: edge.id };
    expect(countWith(items, g, 'area', 'Checking')).toBe(1);
  });
  it('names the filter hiding the most drills', () => {
    expect(mostHidden(items, {})).toBeNull();
    // Checking and U7 match nothing. Without Checking two drills show; without U7 only one.
    expect(mostHidden([a, b, c], { area: 'Checking', age: 'U7' })).toEqual({ key: 'area', count: 2 });
  });
  it('drops a group or skill that no longer sits under the area or group', () => {
    const skill = skillOf(edge.id).id;
    expect(withFilter({ area: 'Skating', group: edge.id, skill }, 'area', 'Checking')).toEqual({ area: 'Checking' });
    expect(withFilter({ group: edge.id, skill }, 'group', skating[1].id)).toEqual({ group: skating[1].id });
    expect(withFilter({ area: 'Skating', skill, main: true }, 'skill', '')).toEqual({ area: 'Skating', main: true });
    expect(withFilter({ skill, main: true }, 'skill', '')).toEqual({});
  });
  it('reads and writes the query string, dropping anything that is not a real option', () => {
    const p = new URLSearchParams('area=Skating&age=U99&part=game&main=1&group=nope');
    const f = parseFilters((k) => p.get(k));
    expect(f).toEqual({ area: 'Skating', part: 'game', main: true });
    expect(filtersToQuery(f).toString()).toBe('area=Skating&part=game&main=1');
    expect(activeKeys(f)).toEqual(['area', 'part']);
    expect(parseFilters((k) => (k === 'main' ? '1' : null))).toEqual({});
  });
});

describe('cardTags', () => {
  it('lists ages in order, and skill groups and skills Main first', () => {
    const t = cardTags(facetsOf({ ...skater, ageGroups: ['U9', 'U7'], topics: [{ topic: skating[1].id, level: 1 }, { topic: edge.id, level: 2 }], skills: [{ skill: skillOf(edge.id).id, level: 2 }] }));
    expect(t.ages).toEqual(['U7', 'U9']);
    expect(t.groups).toEqual([{ name: edge.name, level: 2 }, { name: skating[1].name, level: 1 }]);
    expect(t.skills).toEqual([{ name: skillOf(edge.id).name, level: 2 }]);
    expect(cardTags(facetsOf({ ...skater, topics: [], skills: [] })).groups).toEqual([]);
  });
});
