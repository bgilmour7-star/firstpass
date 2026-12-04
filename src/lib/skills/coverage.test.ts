import { describe, expect, it } from 'vitest';
import { coverage, proposeTopics } from './coverage';
import { library } from './library';

const topic = (name: string) => library.topics.find((t) => t.name === name)!.id;

const d = (label: string, focus: { attribute: string; level: 1 | 2 }[], status: 'live' | 'in_review' = 'live') =>
  ({ id: label, source: { label, url: null }, focus: focus.map((f) => ({ ...f, why: '' })), status, ageGroups: ['U7'] }) as never;

describe('topic coverage (proposal only)', () => {
  it('proposes a topic from a known Hockey Canada code, else falls back to the Main area', () => {
    expect(proposeTopics(d('Hockey Canada U7 Lesson 19 · 2.4.01', [{ attribute: 'Passing', level: 2 }]))).toMatchObject({ basis: 'code', topics: [topic('Passing and receiving')] });
    expect(proposeTopics(d('Coach request', [{ attribute: 'Shooting', level: 2 }, { attribute: 'Skating', level: 1 }]))).toMatchObject({ basis: 'area', topics: [], areas: ['Shooting'] });
    expect(proposeTopics(d('Coach request', [{ attribute: 'Shooting', level: 1 }])).basis).toBe('none');
  });

  it('counts live and in-review drills per topic, and area-only drills separately', () => {
    const rows = coverage([d('x 1.2.02', [{ attribute: 'Skating', level: 2 }]), d('y 1.2.01', [{ attribute: 'Skating', level: 2 }], 'in_review'), d('z', [{ attribute: 'Shooting', level: 2 }])]);
    const edges = rows.find((r) => r.topic === topic('Edge control'))!;
    expect([edges.live, edges.review]).toEqual([1, 1]);
    expect(rows.find((r) => r.topic === topic('Shots'))!.areaOnly).toBe(1);
  });
});
