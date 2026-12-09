import { describe, expect, it } from 'vitest';
import { feedbackReplyEmail, resolutionEmail } from './feedback-emails';

const base = { firstName: 'Dana', kind: 'broken' as const, body: 'Swap keeps showing the same three drills. It started after I cleared the filters.', sentOn: 'Dec 8', note: null, ticket: 212, url: 'https://firstpass.coach/feedback' };

describe('resolutionEmail', () => {
  it('says what happened for each way an item closes', () => {
    expect(resolutionEmail({ ...base, status: 'done' }).text).toContain('is fixed');
    expect(resolutionEmail({ ...base, status: 'done', kind: 'idea' }).text).toContain('is in the app now');
    expect(resolutionEmail({ ...base, status: 'answered' }).text).toContain('an answer');
    expect(resolutionEmail({ ...base, status: 'declined' }).text).toContain('won’t go in this time');
  });
  it('quotes only her first sentence, with the ticket as plain text and no GitHub link', () => {
    const e = resolutionEmail({ ...base, status: 'done' });
    expect(e.subject).toBe('Done: Swap keeps showing the same three drills');
    expect(e.html).not.toContain('It started after');
    expect(e.html).toContain('Ticket #212');
    expect(e.html + e.text).not.toMatch(/github\.com/);
  });
  it('includes Brett’s note and escapes it', () => {
    const e = resolutionEmail({ ...base, status: 'answered', note: 'Try <b>this</b>' });
    expect(e.text).toContain('Note from Brett: Try <b>this</b>');
    expect(e.html).toContain('Try &lt;b&gt;this&lt;/b&gt;');
    expect(e.html).not.toContain('<b>this</b>');
  });
  it('works with no first name and no ticket', () => {
    const e = resolutionEmail({ ...base, firstName: null, ticket: null, status: 'done' });
    expect(e.text.split('\n').find((l) => l.startsWith('Hi'))).toBe('Hi,');
    expect(e.html).not.toContain('Ticket #');
  });
});

describe('feedbackReplyEmail', () => {
  it('keeps Brett’s paragraphs and escapes markup', () => {
    const e = feedbackReplyEmail({ firstName: 'Dana', subject: 'Hello', text: 'Hi Dana,\n\nSee <script>x</script>\n\nBrett' });
    expect(e.subject).toBe('Hello');
    expect(e.html).not.toContain('<script>');
    expect(e.html).toContain('&lt;script&gt;');
    expect(e.text).toContain('Hi Dana,');
  });
});
