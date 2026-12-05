import { describe, expect, it } from 'vitest';
import { calendarSeason, checkEffectiveSeason, checkSeason, dayLabel, goalDefaultDate, seasonDates } from './season-dates';

const ice = (date: string, kind = 'practice', extra: Partial<{ cancelled: boolean; ignored: boolean }> = {}) => ({ date, kind, cancelled: false, ignored: false, ...extra });
const none = { seasonStart: null, seasonEnd: null };

describe('calendarSeason', () => {
  it('is the first and last practice, past ones included', () => {
    expect(calendarSeason([ice('2026-12-10'), ice('2026-10-08'), ice('2027-03-25')])).toEqual({ start: '2026-10-08', end: '2027-03-25' });
  });
  it('ignores games, other ice, cancelled and ignored ice times', () => {
    const feed = [ice('2026-09-01', 'game'), ice('2026-09-02', 'other'), ice('2026-09-03', 'practice', { cancelled: true }), ice('2026-09-04', 'practice', { ignored: true }), ice('2026-10-08'), ice('2027-04-30', 'game')];
    expect(calendarSeason(feed)).toEqual({ start: '2026-10-08', end: '2026-10-08' });
  });
  it('has nothing without practices', () => {
    expect(calendarSeason([])).toEqual({ start: null, end: null });
    expect(calendarSeason([ice('2026-10-08', 'game')])).toEqual({ start: null, end: null });
  });
});

describe('seasonDates', () => {
  const feed = [ice('2026-10-08'), ice('2027-03-25')];
  it('follows the calendar when nothing is typed', () => {
    const s = seasonDates(none, feed);
    expect(s.start).toEqual({ date: '2026-10-08', source: 'calendar' });
    expect(s.end).toEqual({ date: '2027-03-25', source: 'calendar' });
  });
  it('a typed date wins, per date, and still reports what the calendar says', () => {
    const s = seasonDates({ seasonStart: null, seasonEnd: '2027-04-10' }, feed);
    expect(s.start).toEqual({ date: '2026-10-08', source: 'calendar' });
    expect(s.end).toEqual({ date: '2027-04-10', source: 'you' });
    expect(s.calendarEnd).toBe('2027-03-25');
  });
  it('a typed date works with no feed', () => {
    expect(seasonDates({ seasonStart: '2026-10-01', seasonEnd: '2027-03-31' }, []).end).toEqual({ date: '2027-03-31', source: 'you' });
  });
  it('no feed and nothing typed means no date, never a guess', () => {
    const s = seasonDates(none, []);
    expect(s.start).toBeNull();
    expect(s.end).toBeNull();
  });
});

describe('goalDefaultDate', () => {
  const feed = [ice('2026-10-08'), ice('2027-03-25')];
  it('is the season end while it is still ahead', () => {
    expect(goalDefaultDate(seasonDates(none, feed), '2026-12-04')).toBe('2027-03-25');
    expect(goalDefaultDate(seasonDates({ seasonStart: null, seasonEnd: '2027-04-10' }, feed), '2026-12-04')).toBe('2027-04-10');
  });
  it('skips games, cancelled and ignored ice times and past practices', () => {
    const mixed = [ice('2026-12-10'), ice('2027-03-12'), ice('2027-03-20', 'game'), ice('2027-03-25', 'practice', { cancelled: true }), ice('2027-04-01', 'practice', { ignored: true })];
    expect(goalDefaultDate(seasonDates(none, mixed), '2026-12-04')).toBe('2027-03-12');
    expect(goalDefaultDate(seasonDates(none, [ice('2026-11-01')]), '2026-12-04')).toBe('');
  });
  it('is empty once the season has ended, and with no end at all', () => {
    expect(goalDefaultDate(seasonDates(none, feed), '2027-03-25')).toBe('');
    expect(goalDefaultDate(seasonDates(none, feed), '2027-06-01')).toBe('');
    expect(goalDefaultDate(seasonDates(none, []), '2026-12-04')).toBe('');
  });
});

describe('checkSeason', () => {
  it('accepts empty, one date, or an ordered pair', () => {
    expect(checkSeason(null, null)).toBeNull();
    expect(checkSeason('2026-10-01', null)).toBeNull();
    expect(checkSeason('2026-10-01', '2026-10-01')).toBeNull();
    expect(checkSeason('2026-10-01', '2027-03-31')).toBeNull();
  });
  it('refuses an end before the start and things that are not dates', () => {
    expect(checkSeason('2027-03-31', '2026-10-01')).toMatch(/before it starts/);
    expect(checkSeason('2026-13-40', null)).toMatch(/start/);
    expect(checkSeason(null, 'soon')).toMatch(/end/);
  });
});

describe('checkEffectiveSeason', () => {
  const feed = [ice('2026-10-08'), ice('2027-03-25')];
  it('accepts dates that sit inside or around the calendar', () => {
    expect(checkEffectiveSeason(null, null, feed)).toBeNull();
    expect(checkEffectiveSeason(null, '2027-04-10', feed)).toBeNull();
    expect(checkEffectiveSeason('2026-09-15', null, feed)).toBeNull();
  });
  it('refuses a typed end before the calendar start, and a typed start after the calendar end', () => {
    expect(checkEffectiveSeason(null, '2026-09-01', feed)).toMatch(/before it starts.*starts 2026-10-08/);
    expect(checkEffectiveSeason('2027-05-01', null, feed)).toMatch(/before it starts.*ends 2027-03-25/);
  });
  it('still catches two typed dates in the wrong order, and needs no feed', () => {
    expect(checkEffectiveSeason('2027-03-31', '2026-10-01', [])).toMatch(/before it starts/);
    expect(checkEffectiveSeason(null, '2026-09-01', [])).toBeNull();
  });
});

describe('dayLabel', () => {
  it('drops the year in the current year', () => {
    expect(dayLabel('2026-10-08', '2026-12-04')).toBe('Oct 8');
    expect(dayLabel('2027-03-25', '2026-12-04')).toBe('Mar 25, 2027');
  });
});
