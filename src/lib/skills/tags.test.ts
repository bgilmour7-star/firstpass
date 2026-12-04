import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { drillSchema } from '../drills/schema';
import { library } from './library';
import { tagProblems } from './tags';

const dir = join(__dirname, '../../../content/drills');
const drills = readdirSync(dir).map((f) => drillSchema.parse(JSON.parse(readFileSync(join(dir, f), 'utf8'))));
const topic = (name: string) => library.topics.find((t) => t.name === name)!.id;
const focus = (a: string, level: 1 | 2) => ({ attribute: a as never, level, why: '' });

describe('drill topic tags', () => {
  it('every tag in content/drills points at the library, and a tagged drill has a Main topic', () => {
    for (const d of drills) expect(tagProblems(d).errors, d.id).toEqual([]);
    for (const d of drills.filter((x) => x.topics.length)) expect(d.topics.some((t) => t.level === 2), d.id).toBe(true);
  });

  it('errors on unknown or repeated ids; only warns when the area is off', () => {
    const edges = topic('Edge control');
    expect(tagProblems({ topics: [{ topic: 'tp_zzzzzz', level: 1 }], skills: [], focus: [focus('Skating', 2)] }).errors[0]).toMatch(/Unknown topic/);
    expect(tagProblems({ topics: [{ topic: edges, level: 1 }, { topic: edges, level: 2 }], skills: [], focus: [focus('Skating', 2)] }).errors.join()).toMatch(/twice/);
    const off = tagProblems({ topics: [{ topic: edges, level: 2 }], skills: [], focus: [focus('Passing', 2)] });
    expect(off.errors).toEqual([]);
    expect(off.warnings.join()).toMatch(/isn't in this drill's focus/);
  });

  it('drills without tags still validate (additive)', () => {
    const raw = JSON.parse(readFileSync(join(dir, readdirSync(dir)[0]), 'utf8'));
    delete raw.topics;
    delete raw.skills;
    const d = drillSchema.parse(raw);
    expect(d.topics).toEqual([]);
    expect(d.skills).toEqual([]);
  });
});
