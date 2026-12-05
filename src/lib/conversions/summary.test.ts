import { describe, expect, it } from 'vitest';
import { accountFlags, accountFunnel, ago, channelOfAccount, channelOfTeam, dailyCounts, daysAgo, filterAccounts, filterTeams, funnelOf, percent, recentVsBefore, sortAccounts, stepReached, teamFlags, teamFunnel, weeklyCounts, type AccountRow, type TeamRow } from './summary';

const acct = (o: Partial<AccountRow> = {}): AccountRow => ({ code: 'c-0101', createdOn: '2026-11-20', internal: false, invited: false, traced: false, source: null, landing: null, teamsMade: 0, teamsJoined: 0, firstTeamOn: null, planned: false, ranPractice: false, firstPracticeOn: null, firstName: null, method: 'email', practicesRun: 0, lastActiveOn: null, surveyAnswered: false, notes: 0, unsubscribed: false, teamName: null, teamRole: null, teamJoinedOn: null, teamAge: null, ...o });
const tm = (o: Partial<TeamRow> = {}): TeamRow => ({ createdOn: '2026-11-20', ageGroup: 'U7', ice: 'half', headCode: 'c-0101', internal: false, coaches: 1, planned: false, ranPractice: false, firstPracticeOn: null, practicesRun: 0, name: 'Bears', skaters: 8, creatorName: null, lastPracticeOn: null, source: null, traced: false, invited: false, ...o });
const team = (o: Partial<AccountRow> = {}) => ({ teamsMade: 1, ...o });

// 11 → 9 → 6 → 3, like the mockup.
const rows = [
  ...Array.from({ length: 2 }, (_, i) => acct({ code: `c-a${i}` })),
  ...Array.from({ length: 3 }, (_, i) => acct({ code: `c-b${i}`, ...team() })),
  ...Array.from({ length: 3 }, (_, i) => acct({ code: `c-c${i}`, ...team({ planned: true, ranPractice: true, practicesRun: 1 }) })),
  ...Array.from({ length: 3 }, (_, i) => acct({ code: `c-d${i}`, ...team({ planned: true, ranPractice: true, practicesRun: 2 }) })),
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
    expect(f.steps.map((s) => s.label)).toEqual(['Created an account', 'Made or joined a team', 'Ran a practice', 'Ran again']);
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
    const t = tm;
    expect(teamFunnel([t({}), t({ planned: true }), t({ planned: true, ranPractice: true, practicesRun: 1 }), t({ planned: true, ranPractice: true, practicesRun: 2 })]).steps.map((s) => s.count)).toEqual([4, 3, 2, 1]);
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
  it('filters by team, age group and a search over name, team and code', () => {
    const r = [acct({ code: 'c-1', firstName: 'Adam', teamsMade: 1, teamName: 'Angry Birds', teamAge: 'U7' }), acct({ code: 'c-2', firstName: 'Sam' }), acct({ code: 'c-3', teamsJoined: 1, teamName: 'Kings', teamAge: 'U9' })];
    expect(filterAccounts(r, { team: 'none' }).map((x) => x.code)).toEqual(['c-2']);
    expect(filterAccounts(r, { team: 'has', ages: ['U9'] }).map((x) => x.code)).toEqual(['c-3']);
    expect(filterAccounts(r, { q: 'angry' }).map((x) => x.code)).toEqual(['c-1']);
    expect(filterAccounts(r, { q: 'sam' }).map((x) => x.code)).toEqual(['c-2']);
  });
  it('filters teams by coaches, age and creator', () => {
    const r = [tm({ coaches: 1 }), tm({ coaches: 3, ageGroup: 'U9', name: 'Hawks' }), tm({ invited: true })];
    expect(filterTeams(r, { coaches: '2' })).toHaveLength(1);
    expect(filterTeams(r, { ages: ['U9'] })).toHaveLength(1);
    expect(filterTeams(r, { channels: ['Invited to a team'] })).toHaveLength(1);
    expect(channelOfTeam(tm({ traced: true, source: 'google.com' }))).toBe('Search');
    expect(filterTeams(r, { q: 'hawk' })).toHaveLength(1);
  });
  it('filters by day range (inclusive), channel and code', () => {
    const r = [acct({ createdOn: '2026-11-16' }), acct({ createdOn: '2026-11-30', invited: true, code: 'c-0202' })];
    expect(filterAccounts(r, { from: '2026-11-17' })).toHaveLength(1);
    expect(filterAccounts(r, { to: '2026-11-16' })).toHaveLength(1);
    expect(filterAccounts(r, { channels: ['Invited to a team'] })[0].code).toBe('c-0202');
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
import { cleanParams, hrefFor, listOf, periodOf, stuckOf } from './params';

describe('csv', () => {
  it('guards formula cells and quotes commas', () => {
    const out = accountsCsv([acct({ code: '=HYPERLINK("x")', landing: '/a,b' })], () => 'Direct');
    expect(out).toContain(`"'=HYPERLINK(""x"")"`);
    expect(out).toContain('"/a,b"');
  });
});

describe('teamsCsv', () => {
  it('writes a header and guards tab and minus cells', () => {
    const out = teamsCsv([tm({ ageGroup: '-U7', headCode: '\tc-1', coaches: 2, planned: true })]);
    expect(out.split('\r\n')[0]).toBe('made,age_group,ice,head_coach,internal,coaches,planned,ran_practice,first_practice_run,practices_run,last_practice');
    expect(out).toContain("'-U7");
    expect(out).toContain("'\tc-1");
  });
});

describe('params', () => {
  it('takes the first of a repeated value and caps search length', () => {
    const p = cleanParams({ q: ['a'.repeat(50), 'b'], range: ['7', '30'] });
    expect(p.q).toHaveLength(40);
    expect(p.range).toBe('7');
  });
  it('starts the period on the right day, with “All time” at the first row', () => {
    const now = new Date('2026-12-05T20:00:00Z');
    expect(periodOf({ range: '90' }, now).from).toBe('2026-09-07');
    expect(periodOf({}, now).range).toBe('60');
    expect(periodOf({ range: '7' }, now).from).toBe('2026-11-29');
    expect(periodOf({ range: 'all' }, now, '2026-10-25').from).toBe('2026-10-25');
  });
  it('reads a list parameter', () => expect(listOf('Search, Social,,')).toEqual(['Search', 'Social']));
  it('allows stuck only before the last step', () => {
    expect(stuckOf({ stuck: '2' }, 4)).toBe(2);
    expect(stuckOf({ stuck: '3' }, 4)).toBeUndefined();
  });
  it('builds addresses without empty values', () => {
    expect(hrefFor('/x', { range: '7' }, { channel: 'Search', range: undefined })).toBe('/x?channel=Search');
  });
});

describe('sorting, flags and dates', () => {
  it('sorts newest first, by practices or by last active', () => {
    const r = [acct({ code: 'a', createdOn: '2026-11-20', practicesRun: 1, lastActiveOn: '2026-12-01' }), acct({ code: 'b', createdOn: '2026-11-25', practicesRun: 10, lastActiveOn: '2026-11-28' }), acct({ code: 'c', createdOn: '2026-11-22', practicesRun: 2, lastActiveOn: null })];
    expect(sortAccounts(r, 'created').map((x) => x.code)).toEqual(['b', 'c', 'a']);
    expect(sortAccounts(r, 'practices').map((x) => x.code)).toEqual(['b', 'c', 'a']);
    expect(sortAccounts(r, 'last').map((x) => x.code)).toEqual(['a', 'b', 'c']);
  });
  it('flags a possible duplicate account (same first name within a day) once, on the later one', () => {
    const a = acct({ code: 'c-1', firstName: 'Kyle', createdOn: '2026-11-16' });
    const b = acct({ code: 'c-2', firstName: 'kyle', createdOn: '2026-11-17' });
    expect(accountFlags(b, [a, b])).toEqual(['Maybe the same person as c-1']);
    expect(accountFlags(a, [a, b])).toEqual([]);
    expect(accountFlags(acct({ code: 'c-3', firstName: 'Kyle', createdOn: '2026-12-20' }), [a, b])).toEqual([]);
  });
  it('flags the same team name from one creator and ages outside U5 to U9', () => {
    const a = tm({ name: 'Angry Birds' }), b = tm({ name: 'angry birds' }), c = tm({ name: 'Kings', ageGroup: 'U13', headCode: 'c-9' });
    expect(teamFlags(a, [a, b, c])).toEqual(['Same name as another team']);
    expect(teamFlags(c, [a, b, c])).toEqual(['Outside U5 to U9']);
  });
  it('counts whole days ago in words', () => {
    expect(daysAgo('2026-12-03', '2026-12-05')).toBe(2);
    expect([ago(0), ago(1), ago(6)]).toEqual(['Today', 'Yesterday', '6 days ago']);
  });
  it('compares the last 30 days with the 30 before', () => {
    expect(recentVsBefore(['2026-12-04', '2026-12-01', '2026-11-01', '2026-10-20', null, '2026-08-01'], '2026-12-05')).toEqual({ now: 2, before: 2 });
  });
  it('groups days into Monday-start weeks', () => {
    // 2026-11-30 is a Monday.
    const w = weeklyCounts([{ day: '2026-11-29', count: 1 }, { day: '2026-11-30', count: 2 }, { day: '2026-12-06', count: 3 }, { day: '2026-12-07', count: 4 }]);
    expect(w).toEqual([{ week: '2026-11-23', count: 1 }, { week: '2026-11-30', count: 5 }, { week: '2026-12-07', count: 4 }]);
  });
});
