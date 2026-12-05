import { describe, expect, it } from 'vitest';
import { accountFunnel, channelOfAccount, dailyCounts, filterAccounts, funnelOf, percent, stepReached, teamFunnel, type AccountRow, type TeamRow } from './summary';

const acct = (o: Partial<AccountRow> = {}): AccountRow => ({ code: 'c-0101', createdOn: '2026-11-20', internal: false, invited: false, traced: false, source: null, landing: null, teamsMade: 0, teamsJoined: 0, firstTeamOn: null, planned: false, ranPractice: false, firstPracticeOn: null, ...o });
const team = (o: Partial<AccountRow> = {}) => ({ teamsMade: 1, ...o });

// 11 → 9 → 6 → 3, like the mockup.
const rows = [
  ...Array.from({ length: 2 }, (_, i) => acct({ code: `c-a${i}` })),
  ...Array.from({ length: 3 }, (_, i) => acct({ code: `c-b${i}`, ...team() })),
  ...Array.from({ length: 3 }, (_, i) => acct({ code: `c-c${i}`, ...team({ planned: true }) })),
  ...Array.from({ length: 3 }, (_, i) => acct({ code: `c-d${i}`, ...team({ planned: true, ranPractice: true }) })),
];

describe('percent', () => {
  it('rounds half up and handles zero', () => {
    expect(percent(1, 8)).toBe(13); // 12.5
    expect(percent(1, 0)).toBe(0);
  });
});

describe('accountFunnel', () => {
  it('counts each step with its fall-off, overall and total fall-off', () => {
    const f = accountFunnel(rows);
    expect(f.steps.map((s) => s.count)).toEqual([11, 9, 6, 3]);
    expect(f.steps.map((s) => (s.lost === null ? null : `−${s.lost} · ${s.lostPct}%`))).toEqual([null, '−2 · 18%', '−3 · 33%', '−3 · 50%']);
    expect(f.overall).toBe(27);
    expect(f.totalFallOff).toBe(73);
  });
  it('is all zero with no accounts', () => {
    const f = accountFunnel([]);
    expect([f.overall, f.totalFallOff]).toEqual([0, 0]);
  });
});

describe('teamFunnel', () => {
  it('counts teams that planned and ran', () => {
    const t = (o: Partial<TeamRow>): TeamRow => ({ createdOn: '2026-11-20', ageGroup: 'U7', ice: 'half', headCode: 'c-0101', internal: false, coaches: 2, planned: false, ranPractice: false, firstPracticeOn: null, practicesRun: 0, ...o });
    expect(teamFunnel([t({}), t({ planned: true }), t({ planned: true, ranPractice: true })]).steps.map((s) => s.count)).toEqual([3, 2, 1]);
  });
});

describe('filters', () => {
  it('leaves internal accounts out unless asked', () => {
    const r = [acct({ internal: true }), acct()];
    expect(filterAccounts(r, {})).toHaveLength(1);
    expect(filterAccounts(r, { internal: true })).toHaveLength(2);
  });
  it('filters stuck at a step to those who reached it and went no further', () => {
    expect(filterAccounts(rows, { stuck: 1 })).toHaveLength(3);
    expect(filterAccounts(rows, { stuck: 3 })).toHaveLength(3);
    expect(stepReached(rows[0])).toBe(0);
  });
  it('filters by day range (inclusive), channel and code', () => {
    const r = [acct({ createdOn: '2026-11-16' }), acct({ createdOn: '2026-11-30', invited: true, code: 'c-0202' })];
    expect(filterAccounts(r, { from: '2026-11-17' })).toHaveLength(1);
    expect(filterAccounts(r, { to: '2026-11-16' })).toHaveLength(1);
    expect(filterAccounts(r, { channel: 'Invited to a team' })[0].code).toBe('c-0202');
    expect(filterAccounts(r, { q: '0202' })).toHaveLength(1);
  });
});

describe('channelOfAccount', () => {
  it('orders invited, untraced, then the visit channel', () => {
    expect(channelOfAccount(acct({ invited: true }))).toBe('Invited to a team');
    expect(channelOfAccount(acct())).toBe('Not traced');
    expect(channelOfAccount(acct({ traced: true, source: 'google.com' }))).toBe('Search');
    expect(channelOfAccount(acct({ traced: true }))).toBe('Direct');
  });
});

describe('dailyCounts', () => {
  it('fills days with no activity', () => {
    expect(dailyCounts(['2026-11-16', '2026-11-16', '2026-11-18', null], '2026-11-16', '2026-11-18')).toEqual([
      { day: '2026-11-16', count: 2 },
      { day: '2026-11-17', count: 0 },
      { day: '2026-11-18', count: 1 },
    ]);
  });
});

describe('funnelOf', () => {
  it('works for any step list', () => {
    expect(funnelOf(['a', 'b'], [4, 1]).overall).toBe(25);
  });
});

import { accountsCsv, teamsCsv } from './csv';
import { cleanParams, hrefFor, periodOf, stuckOf } from './params';

describe('csv', () => {
  it('guards formula cells and quotes commas', () => {
    const out = accountsCsv([acct({ code: '=HYPERLINK("x")', landing: '/a,b' })], () => 'Direct');
    expect(out).toContain(`"'=HYPERLINK(""x"")"`);
    expect(out).toContain('"/a,b"');
  });
});

describe('teamsCsv', () => {
  it('writes a header and guards tab and minus cells', () => {
    const out = teamsCsv([{ createdOn: '2026-11-20', ageGroup: '-U7', ice: 'half', headCode: '\tc-1', internal: false, coaches: 2, planned: true, ranPractice: false, firstPracticeOn: null, practicesRun: 0 }]);
    expect(out.split('\r\n')[0]).toBe('made,age_group,ice,head_coach,internal,coaches,planned,ran_practice,first_practice_run,practices_run');
    expect(out).toContain("'-U7");
    expect(out).toContain("'\tc-1");
  });
});

describe('params', () => {
  it('takes the first of a repeated value and caps search length', () => {
    const p = cleanParams({ q: ['a'.repeat(50), 'b'], range: ['7', '30'] });
    expect(p.q).toHaveLength(20);
    expect(p.range).toBe('7');
  });
  it('never starts before open sign-up', () => {
    expect(periodOf({ range: '90' }, new Date('2026-12-05T20:00:00Z')).from).toBe('2026-11-16');
    expect(periodOf({ range: '7' }, new Date('2026-12-05T20:00:00Z')).from).toBe('2026-11-29');
  });
  it('allows stuck only before the last step', () => {
    expect(stuckOf({ stuck: '2' }, 4)).toBe(2);
    expect(stuckOf({ stuck: '3' }, 4)).toBeUndefined();
  });
  it('builds addresses without empty values', () => {
    expect(hrefFor('/x', { range: '7' }, { channel: 'Search', range: undefined })).toBe('/x?channel=Search');
  });
});
