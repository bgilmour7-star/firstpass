import { describe, expect, it } from 'vitest';
import { focusCoverage, recentFocus } from './recent-focus';

const plans = [
  { id: 'sun', date: '2026-12-06', type: 'scrimmage' },
  { id: 'thu', date: '2026-12-03', type: 'skills' },
];
const ck = (practiceId: string, focus: { topic: string; skill: string | null } | null, savedAt = '2026-12-06T20:00:00Z') => ({ practiceId, focus, savedAt });

describe('recentFocus', () => {
  it('reads the latest check-in that named a focus, newest practice first', () => {
    const f = recentFocus({ date: '2026-12-10' }, plans, [ck('sun', { topic: 'tp_v7k2kq', skill: null })]);
    expect(f).toMatchObject({ topic: 'tp_v7k2kq', skill: null, label: 'Stopping', from: 'Sunday’s scrimmage' });
  });
  it('names the skill when it belongs to the topic, and drops one that does not', () => {
    expect(recentFocus({ date: '2026-12-10' }, plans, [ck('sun', { topic: 'tp_v7k2kq', skill: 'sk_zt5ych' })])?.skill).toBe('sk_zt5ych');
    expect(recentFocus({ date: '2026-12-10' }, plans, [ck('sun', { topic: 'tp_v7k2kq', skill: 'sk_zzzzzz' })])?.skill).toBeNull();
  });
  it('skips an unknown group, a check-in with no focus, and anything over two weeks old', () => {
    expect(recentFocus({ date: '2026-12-10' }, plans, [ck('sun', { topic: 'tp_nope00', skill: null }), ck('thu', null)])).toBeNull();
    expect(recentFocus({ date: '2026-12-25' }, plans, [ck('sun', { topic: 'tp_v7k2kq', skill: null })])).toBeNull();
  });
});

describe('focusCoverage', () => {
  const byId = new Map([
    ['pass-relay', { funName: 'Pass and Follow Relay', topics: [{ topic: 'tp_d3tzfp' }], skills: [{ skill: 'sk_3qcjfp' }] }],
    ['hot-potato', { funName: 'Hot Potato Partners', topics: [{ topic: 'tp_d3tzfp' }], skills: [] }],
    ['stopping', { funName: 'Stopping School', topics: [{ topic: 'tp_v7k2kq' }], skills: [] }],
  ]);
  it('matches the exact skill when one was named', () => {
    expect(focusCoverage({ topic: 'tp_d3tzfp', skill: 'sk_3qcjfp' }, ['stopping', 'pass-relay', 'hot-potato'], byId)).toEqual(['Pass and Follow Relay']);
  });
  it('matches the topic when only a topic was named, once each, in plan order', () => {
    expect(focusCoverage({ topic: 'tp_d3tzfp', skill: null }, ['hot-potato', 'stopping', 'pass-relay', 'hot-potato'], byId)).toEqual(['Hot Potato Partners', 'Pass and Follow Relay']);
  });
  it('is empty when the plan has nothing for it', () => {
    expect(focusCoverage({ topic: 'tp_d3tzfp', skill: null }, ['stopping', 'missing'], byId)).toEqual([]);
  });
});
