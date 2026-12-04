import { describe, expect, it } from 'vitest';
import { GROUP_IDS } from '../progress/ratings';
import { progressReminderEmail, progressReportEmail, progressScoringEmail } from './progress-emails';
import { reminderInput, reportInput, scoringInput, type Due, type ScoreRow } from '../progress/emails';

const l = { site: 'https://firstpass.coach' };
const due = (kind: Due['kind'], user = 's'): Due => ({ kind, round_id: 'nov', team_id: 't', month: '2026-11-01', user_id: user, email: 'x@example.com', first_name: user === 's' ? 'Sam' : 'Brett', team_name: 'U7 Blue', skaters: 12 });
const row = (round: string, user: string, name: string, finished: boolean, answers: ScoreRow['answers'] = null): ScoreRow => ({ round_id: round, month: round === 'nov' ? '2026-11-01' : '2026-10-01', skaters: 12, user_id: user, first_name: name, scores: true, emails: true, finished, answers: finished ? answers : null });

const rows: ScoreRow[] = [
  row('nov', 'b', 'Brett', true, { Skating: [1, 4, 6, 1, 0], Shooting: [5, 6, 1, 0, 0] }),
  row('nov', 'k', 'Kara', true, { Skating: [0, 4, 5, 3, 0], Shooting: [1, 4, 5, 2, 0] }),
  row('nov', 's', 'Sam', false, { Skating: [9, 9, 9, 9, 9] }),
  row('oct', 'b', 'Brett', true, { Skating: [2, 5, 5, 0, 0], Shooting: [5, 6, 1, 0, 0] }),
  row('oct', 's', 'Sam', false),
];

describe('progress scoring email', () => {
  it('starts from last month only for a coach who scored it, and names the other scorers', () => {
    const sam = progressScoringEmail(scoringInput(due('scoring'), rows, l));
    expect(sam.subject).toBe('Time for November’s progress scoring');
    expect(sam.text).not.toContain('October answers');
    // Brett and Kara have finished, so they won't get it: nobody else is named.
    expect(sam.text).not.toContain('get this too');
    const lastRated = rows.map((r) => (r.round_id === 'oct' && r.finished ? { ...r, ratings: { g: 3 } } : r));
    const brett = progressScoringEmail(scoringInput(due('scoring', 'b'), lastRated, l));
    expect(brett.text).toContain('see your October rating');
    expect(brett.html).toContain('https://firstpass.coach/progress/score');
    // Before anyone finishes: names only coaches who'll get it (emails on).
    const open = rows.map((r) => ({ ...r, finished: false, emails: r.user_id !== 'k' }));
    expect(progressScoringEmail(scoringInput(due('scoring', 'b'), open, l)).text).toContain('Sam gets this too');
  });
});

describe('progress reminder email', () => {
  it('names only the coaches who have finished, never their answers', () => {
    const e = progressReminderEmail(reminderInput(due('reminder'), rows, l));
    expect(e.subject).toBe('November’s progress report is out. Add your scores to see it');
    expect(e.text).toContain('Brett and Kara have scored, Sam.');
    expect(e.html).not.toContain('2.6');
  });
  it('reads as a plain reminder when nobody has scored', () => {
    const e = progressReminderEmail(reminderInput(due('reminder'), rows.map((r) => ({ ...r, finished: false })), l));
    expect(e.subject).toBe('November’s progress scoring is still open');
  });
});

describe('progress report email', () => {
  const input = reportInput(due('report', 'b'), rows, l)!;
  const e = progressReportEmail(input);
  it('names only coaches who finished', () => {
    expect(input.coaches).toEqual(['Brett', 'Kara']);
    expect(e.text).not.toContain('Sam');
    expect(e.html).not.toContain('Sam');
  });
  it('leads with the skill that moved most, and shows the gap', () => {
    expect(e.subject).toBe('November progress report: skating up 0.5');
    expect(e.text).toContain('Skating: 2.8 (+0.5)');
    expect(input.gap?.attribute).toBe('Shooting');
    expect(e.text).toContain('Brett 1.7 · Kara 2.7');
  });
  it('says first report when there is nothing to compare', () => {
    const first = reportInput(due('report', 'b'), rows.filter((r) => r.round_id === 'nov'), l)!;
    expect(first.first).toBe(true);
    expect(progressReportEmail(first).subject).toBe('Your first progress report: November');
  });
});

describe('progress report email from skill group ratings', () => {
  const ids = GROUP_IDS;
  const rated = (round: string, user: string, name: string, level: number): ScoreRow => ({ ...row(round, user, name, true), skaters: 0, answers: null, ratings: Object.fromEntries(ids.map((id) => [id, level])) });
  const rrows = [rated('nov', 'b', 'Brett', 4), rated('nov', 'k', 'Kara', 2), rated('oct', 'b', 'Brett', 3), rated('oct', 'k', 'Kara', 2)];
  const input = reportInput(due('report', 'b'), rrows, l)!;
  const e = progressReportEmail(input);
  it('counts coaches who only have ratings, and says nothing about skater counts', () => {
    expect(input.coaches).toEqual(['Brett', 'Kara']);
    expect(e.text).not.toContain('0 skaters');
    expect(e.html).not.toContain('0 skaters');
    expect(e.text).toContain('3.0');
  });
});

describe('first ratings round after counts rounds', () => {
  it('does not promise last month\u2019s rating, and ignores a coach with neither answers nor ratings', () => {
    const e = progressScoringEmail(scoringInput(due('scoring', 'b'), rows, l));
    expect(e.text).not.toContain('rating next to');
    const empty = rows.map((r) => (r.round_id === 'nov' && r.finished ? { ...r, answers: {} as ScoreRow['answers'], ratings: null } : r));
    expect(reportInput(due('report', 'b'), empty, l)).toBeNull();
  });
});

describe('every progress email', () => {
  const all = [progressScoringEmail(scoringInput(due('scoring'), rows, l)), progressReminderEmail(reminderInput(due('reminder'), rows, l)), progressReportEmail(reportInput(due('report', 'b'), rows, l)!)];
  it('has a way to turn them off, in the html and the text', () => {
    for (const e of all) {
      expect(e.html).toContain('Turn progress emails off');
      expect(e.text).toContain('https://firstpass.coach/account#emails');
    }
  });
  it('escapes a team name', () => {
    const e = progressScoringEmail({ ...scoringInput(due('scoring'), rows, l), teamName: '<b>U7</b>' });
    expect(e.html).not.toContain('<b>U7</b>');
  });
});
