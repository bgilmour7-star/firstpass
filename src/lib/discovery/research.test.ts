import { describe, expect, it } from 'vitest';
import { sampleData } from './sample';
import type { SurveyResponse } from './schema';
import { answerDays, answersFunnel, callBoard, rankThemes } from './research';

const now = new Date('2026-11-05T12:00:00Z');
const d = sampleData(now);
const byId = new Map(d.people.map((p) => [p.id, p]));

describe('answersFunnel', () => {
  const f = answersFunnel(d.people, d.responses);
  it('counts people at each step and never rises', () => {
    expect(f.steps.map((s) => s.label)).toEqual(['Asked', 'Answered', 'Wants a call', 'Call booked', 'Call done']);
    const c = f.steps.map((s) => s.count);
    expect(c[0]).toBe(6);
    expect(c[1]).toBeLessThanOrEqual(c[0]);
    for (let i = 1; i < c.length; i++) expect(c[i]).toBeLessThanOrEqual(c[i - 1]);
  });
  it('total fall-off is 100 minus overall', () => expect(f.totalFallOff).toBe(100 - f.overall));
  it('counts a person once with two answers', () => {
    const two = [d.responses[0], { ...d.responses[0], id: 'dup' }];
    expect(answersFunnel(d.people, two).steps[1].count).toBe(1);
  });
});

describe('answerDays', () => {
  it('has one entry per day, including empty ones', () => {
    const days = answerDays(d.responses, '2026-10-30', '2026-11-05');
    expect(days).toHaveLength(7);
    expect(days.reduce((n, x) => n + x.count, 0)).toBeLessThanOrEqual(d.responses.length);
  });
});

describe('rankThemes', () => {
  const t = rankThemes(d.responses, d.notes, byId, now);
  it('puts the most used first, with research codes not emails', () => {
    expect(t[0].label).toBe('Kids standing around between drills');
    expect(t[0].n).toBe(3);
    for (const e of t.flatMap((x) => x.evidence)) expect(e.code === null || /^c-\d+$/.test(e.code)).toBe(true);
  });
  it('flags a theme first used in the last 7 days as new', () => {
    const later = rankThemes(d.responses, d.notes, byId, new Date('2027-03-01T00:00:00Z'));
    expect(later.every((x) => !x.isNew)).toBe(true);
  });
  it('caps evidence at 3', () => expect(Math.max(...t.map((x) => x.evidence.length))).toBeLessThanOrEqual(3));
});

describe('callBoard', () => {
  const b = callBoard(d.responses);
  it('sorts only people who want a call into columns', () => {
    const n = b.columns.reduce((s, c) => s + c.rows.length, 0);
    expect(n).toBeLessThanOrEqual(d.responses.filter((r) => r.wantsCall).length);
    expect(b.columns.map((c) => c.label)).toEqual(['To book', 'Booked', 'Done']);
  });
  it('counts gift cards', () => expect(b.cards.owed).toBe(d.responses.filter((r) => r.giftCard === 'owed').length));
});

const base = d.responses[0];
const at = (id: string, createdAt: string, extra: Partial<SurveyResponse> = {}): SurveyResponse => ({ ...base, id, createdAt, ...extra });

describe('dates and edges', () => {
  it('buckets by Vancouver day, with empty days as 0', () => {
    // B.C. is UTC-7 year-round since 2026-11-01, so 06:30Z is still the night before.
    const days = answerDays([at('a', '2026-11-05T06:30:00Z'), at('b', '2026-11-05T09:00:00Z')], '2026-11-03', '2026-11-05');
    expect(days).toEqual([
      { day: '2026-11-03', count: 0 },
      { day: '2026-11-04', count: 1 },
      { day: '2026-11-05', count: 1 },
    ]);
  });
  it('"new" is first used in the last 7 Vancouver days, not before', () => {
    const t = (iso: string) => rankThemes([at('x', iso, { themes: ['Z'] })], [], new Map(), new Date('2026-11-12T20:00:00Z'))[0].isNew;
    expect(t('2026-11-06T20:00:00Z')).toBe(true); // 6 days ago
    expect(t('2026-11-05T20:00:00Z')).toBe(false); // 7 days ago
  });
  it('keeps U11+ read-only answers off the calls board', () => {
    const b = callBoard([at('ro', '2026-11-01T00:00:00Z', { wantsCall: true, callStatus: 'to_book', readOnly: true })]);
    expect(b.columns.every((c) => c.rows.length === 0)).toBe(true);
  });
  it('handles no data', () => {
    expect(answersFunnel([], []).totalFallOff).toBe(0);
    expect(rankThemes([], [], new Map(), now)).toEqual([]);
    expect(callBoard([]).columns.map((c) => c.rows.length)).toEqual([0, 0, 0]);
  });
});
