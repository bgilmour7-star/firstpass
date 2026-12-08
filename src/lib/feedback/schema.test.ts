import { describe, expect, it } from 'vitest';
import { coachState, describeDevice, feedbackInput, isFinal } from './schema';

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
