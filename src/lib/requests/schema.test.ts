import { describe, expect, it } from 'vitest';
import { parseFeedback, parseLinks, requestInput, stateLine, waitingForRedraw } from './schema';

describe('drill requests', () => {
  it('accepts a new-drill request with a link', () => {
    const r = requestInput.safeParse({ kind: 'new', answers: { part: 'game', shape: 'basic', focus: ['Skating'], minutes: 8 }, description: 'Kids skate through a tunnel of coaches legs', links: ['https://example.com/drill'] });
    expect(r.success).toBe(true);
  });
  it('rejects a link that is not a web address', () => {
    const r = requestInput.safeParse({ kind: 'new', answers: { focus: [] }, description: 'Kids skate through a tunnel', links: ['javascript:alert(1)'] });
    expect(r.success).toBe(false);
  });
  it('limits focus to two skills', () => {
    const r = requestInput.safeParse({ kind: 'new', answers: { focus: ['Skating', 'Passing', 'Shooting'] }, description: 'Kids skate through a tunnel', links: [] });
    expect(r.success).toBe(false);
  });
  it('says where a request is in plain words', () => {
    expect(stateLine({ state: 'declined', kind: 'new', reason: 'Too much waiting' })).toBe('Not this time: Too much waiting');
    expect(stateLine({ state: 'accepted', kind: 'change', reason: null })).toBe('Changed');
  });
  it('keeps well-formed feedback notes and drops broken ones', () => {
    expect(parseFeedback([{ text: 'Move the nets out', at: '2026-11-25T18:00:00Z' }, { text: 3 }, null])).toEqual([{ text: 'Move the nets out', at: '2026-11-25T18:00:00Z' }]);
    expect(parseFeedback('nope')).toEqual([]);
  });
  it('knows a change sent back for a redraw is waiting for a redraw', () => {
    const note = [{ text: 'Move the nets out', at: '2026-11-25T18:00:00Z' }];
    expect(waitingForRedraw({ state: 'sent', feedback: note })).toBe(true);
    expect(waitingForRedraw({ state: 'sent', feedback: [] })).toBe(false);
    expect(waitingForRedraw({ state: 'drafted', feedback: note })).toBe(false);
  });
});

describe('request links (decision 0069)', () => {
  const base = { kind: 'new', answers: { focus: [] }, description: 'Kids skate through a tunnel' };
  it('classifies videos and pages, drops blanks and repeats', () => {
    const r = requestInput.parse({ ...base, links: ['https://youtu.be/VgBkCitnQhw', '', 'https://www.youtube.com/watch?v=VgBkCitnQhw', 'https://example.com/plan.pdf'] });
    expect(r.kind === 'new' && r.links.map((l) => l.kind)).toEqual(['video', 'page']);
  });
  it('takes none, and rejects a sixth link or an http one', () => {
    expect(requestInput.safeParse(base).success).toBe(true);
    const six = Array.from({ length: 6 }, (_, i) => `https://example.com/${i}`);
    expect(requestInput.safeParse({ ...base, links: six }).success).toBe(false);
    expect(requestInput.safeParse({ ...base, links: ['http://example.com'] }).success).toBe(false);
  });
  it('reads an old row that only has `link`', () => {
    expect(parseLinks([], 'https://example.com/a')).toEqual([{ url: 'https://example.com/a', kind: 'page', provider: 'other' }]);
    expect(parseLinks([], 'http://example.com/old')).toEqual([{ url: 'http://example.com/old', kind: 'page', provider: 'other' }]);
    expect(parseLinks([{ url: 'javascript:alert(1)', kind: 'page', provider: 'other' }], null)).toEqual([]);
    expect(parseLinks([], null)).toEqual([]);
    expect(parseLinks(undefined, 'not a link')).toEqual([]);
  });
});
