import { describe, expect, it } from 'vitest';
import { ADDONS, draftMessage, pageWords, subjectFor } from './compose';

const item = { kind: 'broken' as const, body: 'Swap keeps showing the same three drills.', pagePath: '/plans/6f9619ff-8b86-d011-b42d-00c04fc964ff', device: 'iPhone · Safari', appVersion: '7731d7b', githubIssue: 212, createdAt: '2026-12-08T20:00:00Z' };

describe('draftMessage', () => {
  it('greets by first name and signs off as Brett', () => {
    const m = draftMessage('looking', [], item, 'Dana');
    expect(m.startsWith('Hi Dana,')).toBe(true);
    expect(m.trimEnd().endsWith('Brett')).toBe(true);
    expect(draftMessage('looking', [], item, null).startsWith('Hi,\n')).toBe(true);
  });
  it('adds only the lines that are switched on', () => {
    const none = draftMessage('looking', [], item, 'Dana');
    expect(none).not.toContain('You wrote');
    expect(none).not.toContain('#212');
    const all = draftMessage('looking', [...ADDONS], item, 'Dana');
    expect(all).toContain('You wrote: “Swap keeps showing');
    expect(all).toContain('ticket #212');
    expect(all).toContain('iPhone · Safari');
    expect(all).toContain('Dec 8');
  });
  it('never puts an id or a path in the message', () => {
    const all = draftMessage('detail', [...ADDONS], item, 'Dana');
    expect(all).not.toMatch(/6f9619ff|\/plans/);
  });
  it('skips the ticket line when there is no ticket', () => {
    expect(draftMessage('fixed', ['ticket'], { ...item, githubIssue: null }, 'Dana')).not.toContain('ticket');
  });
});

describe('subjectFor and pageWords', () => {
  it('builds a subject from her first sentence', () => {
    expect(subjectFor('fixed', item)).toBe('Fixed: Swap keeps showing the same three drills');
    expect(subjectFor('no', item)).toBe('About your broken feedback');
  });
  it('turns a path into words', () => {
    expect(pageWords('/plans/abc')).toBe('a practice plan');
    expect(pageWords('/')).toBe('the home screen');
  });
});
