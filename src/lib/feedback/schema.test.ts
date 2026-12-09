import { describe, expect, it } from 'vitest';
import { coachState, describeDevice, feedbackInput, isFinal, matches, nextResolvedAt, statusUpdate, titleOf, type Feedback } from './schema';

describe('feedbackInput', () => {
  const ok = { kind: 'broken', body: 'Swap keeps showing the same drills', pagePath: '/plans/abc', device: 'iPhone · Safari', replyOk: true };
  it('accepts a normal item', () => expect(feedbackInput.safeParse(ok).success).toBe(true));
  it('rejects a body that is too short or too long', () => {
    expect(feedbackInput.safeParse({ ...ok, body: 'no' }).success).toBe(false);
    expect(feedbackInput.safeParse({ ...ok, body: 'x'.repeat(2001) }).success).toBe(false);
  });
  it('falls back to / for a bad page and an empty device', () => {
    const r = feedbackInput.parse({ ...ok, pagePath: 'https://evil.example', device: 5 });
    expect(r.pagePath).toBe('/');
    expect(r.device).toBe('');
  });
  it('rejects an unknown kind', () => expect(feedbackInput.safeParse({ ...ok, kind: 'rant' }).success).toBe(false));
});

describe('coachState', () => {
  it('says Fixed for a broken item and Done for the rest', () => {
    expect(coachState({ status: 'done', kind: 'broken' }).label).toBe('Fixed');
    expect(coachState({ status: 'done', kind: 'idea' }).label).toBe('Done');
  });
  it('shows Sent until Brett plans or closes it', () => {
    expect(coachState({ status: 'new', kind: 'idea' }).label).toBe('Sent');
    expect(coachState({ status: 'triaged', kind: 'idea' }).label).toBe('Sent');
    expect(coachState({ status: 'declined', kind: 'idea' }).label).toBe('Not this time');
  });
  it('only Done, Answered and Won’t do end an item', () => {
    expect(['new', 'triaged', 'planned'].some((s) => isFinal(s as never))).toBe(false);
    expect(['done', 'answered', 'declined'].every((s) => isFinal(s as never))).toBe(true);
  });
});

describe('describeDevice', () => {
  it('names the phone, browser and whether it is the installed app', () => {
    expect(describeDevice('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0) AppleWebKit Version/18 Mobile Safari/604.1', true)).toBe('iPhone · Safari · installed app');
    expect(describeDevice('Mozilla/5.0 (Windows NT 10.0) Chrome/140 Safari/537', false)).toBe('Windows · Chrome');
  });
});

const item = (o: Partial<Feedback> = {}): Feedback => ({ id: 'a', userId: 'u', teamId: null, teamName: null, kind: 'broken', body: 'x', pagePath: '/', device: '', appVersion: '', replyOk: true, status: 'new', coachNote: null, themes: [], githubIssue: null, createdAt: '2026-12-08T00:00:00Z', resolvedAt: null, resolutionEmailedAt: null, ...o });

describe('inbox filters', () => {
  it('Needs reply is open items from coaches who said OK to email', () => {
    expect(matches(item(), 'reply')).toBe(true);
    expect(matches(item({ replyOk: false }), 'reply')).toBe(false);
    expect(matches(item({ status: 'done' }), 'reply')).toBe(false);
  });
  it('filters by kind, newness and ticket', () => {
    expect(matches(item({ kind: 'idea' }), 'broken')).toBe(false);
    expect(matches(item({ status: 'triaged' }), 'new')).toBe(false);
    expect(matches(item({ githubIssue: 212 }), 'github')).toBe(true);
  });
});

describe('titleOf', () => {
  it('uses the first sentence', () => expect(titleOf('Swap keeps showing the same drills. It was fine last week.')).toBe('Swap keeps showing the same drills'));
  it('cuts a long run-on', () => expect(titleOf('a'.repeat(200)).length).toBeLessThanOrEqual(90));
});

describe('statusUpdate', () => {
  it('needs a real id and a known status', () => {
    expect(statusUpdate.safeParse({ id: 'nope', status: 'done', note: null }).success).toBe(false);
    expect(statusUpdate.safeParse({ id: '6f9619ff-8b86-d011-b42d-00c04fc964ff', status: 'shipped', note: null }).success).toBe(false);
    expect(statusUpdate.safeParse({ id: '6f9619ff-8b86-d011-b42d-00c04fc964ff', status: 'declined', note: 'Not this season' }).success).toBe(true);
  });
});

describe('nextResolvedAt', () => {
  const now = '2026-12-09T00:00:00Z';
  it('stamps the first time an item closes', () => expect(nextResolvedAt('done', null, now)).toBe(now));
  it('keeps the original date when only the note changes', () => expect(nextResolvedAt('done', '2026-12-02T00:00:00Z', now)).toBe('2026-12-02T00:00:00Z'));
  it('clears it when the item is reopened', () => expect(nextResolvedAt('planned', '2026-12-02T00:00:00Z', now)).toBeNull());
});
