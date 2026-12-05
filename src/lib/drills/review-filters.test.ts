import { describe, expect, it } from 'vitest';
import { countWith, filtersToQuery, matchesFilters, parseFilters, activeKeys } from './review-filters';
import { facetsOf, sourceGroup } from './facets';
import { library } from '@/lib/skills/library';
import fs from 'node:fs';
import { drillSchema } from './schema';

const drill = (id: string) => drillSchema.parse(JSON.parse(fs.readFileSync(`content/drills/${id}.json`, 'utf8')));
const circuit = facetsOf(drill('u9-the-circuit'));
const stick = facetsOf(drill('u9-stick-checks'));
const checking = library.topics.find((t) => t.area === 'Checking')!;

describe('facetsOf', () => {
  it('counts an area through focus and through skill group tags, taking the higher level', () => {
    expect(circuit.area['Skating']).toBe(2);
    // Stick checks is tagged in Checking but its focus has no Checking: the tag still counts.
    expect(stick.area['Checking']).toBe(2);
    expect(stick.topic[checking.id]).toBe(2);
  });
  it('lists what still needs work', () => {
    expect(stick.needs).toContain('warnings');
    expect(circuit.needs).toContain('no-skills');
    expect(facetsOf({ ...drill('u9-the-circuit'), topics: [], skills: [] }).needs).toContain('untagged');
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
  const items = [circuit, stick];
  it('matches Some or Main, and only Main when asked', () => {
    expect(matchesFilters(circuit, { area: 'Shooting' })).toBe(true);
    expect(matchesFilters(circuit, { area: 'Shooting', main: true })).toBe(false);
    expect(matchesFilters(circuit, { area: 'Skating', main: true })).toBe(true);
  });
  it('combines filters', () => {
    expect(matchesFilters(stick, { area: 'Checking', age: 'U9' })).toBe(true);
    expect(matchesFilters(stick, { area: 'Checking', age: 'U5' })).toBe(false);
  });
  it('counts what an option would leave, with the other filters on', () => {
    expect(countWith(items, {}, 'area', 'Checking')).toBe(1);
    expect(countWith(items, { area: 'Checking' }, 'area', 'Skating')).toBe(1);
    expect(countWith(items, { area: 'Checking' }, 'area', '')).toBe(2);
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
