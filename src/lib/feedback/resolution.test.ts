import { describe, expect, it, vi } from 'vitest';
import { sendClosingEmail } from './resolution';
import type { Feedback } from './schema';

const item = (o: Partial<Feedback> = {}): Feedback => ({ id: 'f1', userId: 'u', teamId: null, teamName: null, kind: 'broken', body: 'Swap is broken. More words.', pagePath: '/', device: '', appVersion: '', replyOk: true, status: 'done', coachNote: null, themes: [], githubIssue: 12, createdAt: '2026-12-08T20:00:00Z', resolvedAt: null, resolutionEmailedAt: null, ...o });

function setup(o: { claim?: boolean; contact?: { email: string; firstName: string | null } | null; send?: boolean } = {}) {
  const store = {
    claimResolutionEmail: vi.fn(async () => o.claim ?? true),
    releaseResolutionEmail: vi.fn(async () => undefined),
    contact: vi.fn(async () => (o.contact === undefined ? { email: 'dana@example.com', firstName: 'Dana' } : o.contact)),
    logMail: vi.fn(async () => undefined),
  };
  const sendMail = vi.fn(async () => o.send ?? true);
  return { store, sendMail, run: (i: Feedback) => sendClosingEmail(store, i, { sendMail, site: 'https://firstpass.coach' }) };
}

describe('sendClosingEmail', () => {
  it('sends once for Done, Answered and Won’t do, and logs it', async () => {
    for (const status of ['done', 'answered', 'declined'] as const) {
      const t = setup();
      expect(await t.run(item({ status }))).toBe('sent');
      expect(t.sendMail).toHaveBeenCalledTimes(1);
      expect(t.store.logMail).toHaveBeenCalledWith('f1', 'resolution', 'firstpass', expect.any(String));
    }
  });
  it('sends nothing for New, Triaged or Planned, and does not even claim', async () => {
    for (const status of ['new', 'triaged', 'planned'] as const) {
      const t = setup();
      expect(await t.run(item({ status }))).toBe('none');
      expect(t.store.claimResolutionEmail).not.toHaveBeenCalled();
      expect(t.sendMail).not.toHaveBeenCalled();
    }
  });
  it('sends nothing, and looks up no address, when she said not to email', async () => {
    const t = setup();
    expect(await t.run(item({ replyOk: false }))).toBe('off');
    expect(t.store.contact).not.toHaveBeenCalled();
    expect(t.sendMail).not.toHaveBeenCalled();
  });
  it('does not send twice: a lost claim means it already went', async () => {
    const t = setup({ claim: false });
    expect(await t.run(item())).toBe('none');
    expect(t.sendMail).not.toHaveBeenCalled();
  });
  it('gives the claim back when there is no address, so closing again can try again', async () => {
    const t = setup({ contact: null });
    expect(await t.run(item())).toBe('no-address');
    expect(t.store.releaseResolutionEmail).toHaveBeenCalledWith('f1');
  });
  it('gives the claim back when Resend fails', async () => {
    const t = setup({ send: false });
    expect(await t.run(item())).toBe('failed');
    expect(t.store.releaseResolutionEmail).toHaveBeenCalledWith('f1');
    expect(t.store.logMail).not.toHaveBeenCalled();
  });
  it('gives the claim back when something throws, and rethrows', async () => {
    const t = setup();
    t.sendMail.mockRejectedValueOnce(new Error('boom'));
    await expect(t.run(item())).rejects.toThrow('boom');
    expect(t.store.releaseResolutionEmail).toHaveBeenCalledWith('f1');
  });
});
