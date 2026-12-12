import { describe, expect, it } from 'vitest';
import { practiceGear } from './run-sheet';
import type { Drill } from '@/lib/drills/schema';
import type { Block } from '@/lib/plans/schema';

const d = (id: string, gear: string) => [id, { id, gear } as unknown as Drill] as const;

describe('practiceGear', () => {
  it('lists each drill’s gear once, in plan order, and skips None', () => {
    const drills = new Map([d('a', '1 puck each'), d('b', 'None'), d('c', '5 cones'), d('e', '1 Puck Each')]);
    const blocks = [
      { id: '1', kind: 'drill', drillId: 'a', minutes: 6, levels: [1] },
      { id: '2', kind: 'drill', drillId: 'b', minutes: 6, levels: [1] },
      { id: '3', kind: 'stations', drillId: 'c', minutes: 8, zones: {} },
      { id: '4', kind: 'drill', drillId: 'e', minutes: 6, levels: [1] },
      { id: '5', kind: 'activity', title: 'Water', minutes: 2 },
    ] as unknown as Block[];
    expect(practiceGear(blocks, drills)).toEqual(['1 puck each', '5 cones']);
  });
});
