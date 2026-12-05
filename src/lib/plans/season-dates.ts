// A team's season start and end (build plan 2.2). The head coach can type either date; with none typed the date
// follows the calendar feed: the first and last PRACTICE in it (games and other ice don't set a season).
// Pure. Never a guessed date: no override and no feed means no date.

export type SeasonSource = 'you' | 'calendar';
export type SeasonDate = { date: string; source: SeasonSource };
type Ice = { date: string; kind: string; cancelled: boolean; ignored: boolean };
type Set = { seasonStart: string | null; seasonEnd: string | null };

export type SeasonDates = {
  start: SeasonDate | null;
  end: SeasonDate | null;
  /** What the feed alone says, for showing next to a typed date. Null with no practices. */
  calendarStart: string | null;
  calendarEnd: string | null;
};

const DATE = /^\d{4}-\d{2}-\d{2}$/;
export const isDate = (s: string) => DATE.test(s) && !Number.isNaN(Date.parse(s + 'T12:00:00Z'));

/** First and last practice date in the feed, past ones included. Cancelled and ignored ice times don't count. */
export function calendarSeason(ice: Ice[]): { start: string | null; end: string | null } {
  const dates = ice.filter((e) => e.kind === 'practice' && !e.cancelled && !e.ignored).map((e) => e.date).sort();
  return { start: dates[0] ?? null, end: dates.at(-1) ?? null };
}

/** What the team's season is: the coach's date if they typed one, else the calendar's, else none. */
export function seasonDates(team: Set, ice: Ice[]): SeasonDates {
  const cal = calendarSeason(ice);
  const pick = (typed: string | null, fromCal: string | null): SeasonDate | null =>
    typed ? { date: typed, source: 'you' } : fromCal ? { date: fromCal, source: 'calendar' } : null;
  return { start: pick(team.seasonStart, cal.start), end: pick(team.seasonEnd, cal.end), calendarStart: cal.start, calendarEnd: cal.end };
}

/** The date a new goal starts with: the season's end, if it is still ahead. Never a date in the past, never a guess. */
export function goalDefaultDate(season: SeasonDates, today: string): string {
  const end = season.end?.date;
  return end && end > today ? end : '';
}

/** A typed season is fine when each date is a real date and the end isn't before the start (empty means follow the calendar). */
export function checkSeason(start: string | null, end: string | null): string | null {
  if (start && !isDate(start)) return 'The season start isn’t a date.';
  if (end && !isDate(end)) return 'The season end isn’t a date.';
  if (start && end && end < start) return 'The season can’t end before it starts.';
  return null;
}

/** The same check on the dates that will actually apply: a typed end can't land before the calendar's start, nor a typed start after the calendar's end. */
export function checkEffectiveSeason(start: string | null, end: string | null, ice: Ice[]): string | null {
  const bad = checkSeason(start, end);
  if (bad) return bad;
  const s = seasonDates({ seasonStart: start, seasonEnd: end }, ice);
  if (s.start && s.end && s.end.date < s.start.date) {
    return `The season can’t end before it starts. ${start && !end ? `Your calendar ends ${s.end.date}.` : end && !start ? `Your calendar starts ${s.start.date}.` : ''}`.trim();
  }
  return null;
}

/** "Oct 8" in the team's own calendar, with the year when it isn't this one. */
export function dayLabel(date: string, today: string): string {
  const d = new Date(date + 'T12:00:00Z');
  const sameYear = date.slice(0, 4) === today.slice(0, 4);
  return d.toLocaleDateString('en-CA', { timeZone: 'UTC', month: 'short', day: 'numeric', ...(sameYear ? {} : { year: 'numeric' }) });
}
