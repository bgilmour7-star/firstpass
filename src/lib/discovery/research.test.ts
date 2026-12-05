import { describe, expect, it } from 'vitest';
import { sampleData } from './sample';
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
