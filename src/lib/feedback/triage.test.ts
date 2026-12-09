import { describe, expect, it } from 'vitest';
import { cleanThemes, draftProblems, triageInput } from './triage';

describe('cleanThemes', () => {
  it('lower-cases, dedupes, drops odd ones and keeps four', () => {
    expect(cleanThemes(['Swap', 'swap', 'filters-stuck', 'Not Saving', 'x'.repeat(50), '12 rink', 'a', 'b', 'c'])).toEqual(['swap', 'filters stuck', 'not saving', 'a']);
  });
  it('rejects themes with symbols, sentences and names that look like emails', () => {
    expect(cleanThemes(['dana@example.com', 'one two three four five', 'what? why', ''])).toEqual([]);
  });
});

describe('triageInput', () => {
  const id = '11111111-2222-4333-8444-555555555555';
  it('cleans themes and turns blanks into null', () => {
    const r = triageInput.parse({ id, themes: ['Swap', 'swap'], note: '  ', draft: '' });
    expect(r).toEqual({ id, themes: ['swap'], note: null, draft: null });
  });
  it('refuses an over-long draft or a bad id', () => {
    expect(triageInput.safeParse({ id, themes: [], draft: 'x'.repeat(2001) }).success).toBe(false);
    expect(triageInput.safeParse({ id: 'nope', themes: [] }).success).toBe(false);
  });
});

describe('draftProblems', () => {
  it('flags placeholders, dates and links', () => {
    expect(draftProblems('Hi [name], fixed by Friday. See https://x.y')).toEqual(['has a placeholder left in it', 'promises a date', 'has a link']);
  });
  it('catches other ways of promising a time', () => {
    for (const t of ['Fixed this week.', 'It will be in the next release.', 'Soon, I hope.', 'Done within a few days.', 'Back tomorrow.']) expect(draftProblems(t), t).toContain('promises a date');
  });
  it('does not flag a past date', () => {
    expect(draftProblems('Thanks for your note on Monday.')).toEqual([]);
  });
  it('lets a plain reply through', () => {
    expect(draftProblems('Hi Dana,\n\nThanks for flagging this. I’m looking into it.\n\nBrett')).toEqual([]);
  });
});
