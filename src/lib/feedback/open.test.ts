import { afterEach, describe, expect, it, vi } from 'vitest';
import { FEEDBACK_EVENT, openFeedback, type FeedbackPreset } from './open';

describe('openFeedback', () => {
  afterEach(() => vi.unstubAllGlobals());
  it('sends the preset to whoever is listening', () => {
    const win = new EventTarget();
    vi.stubGlobal('window', win);
    const seen: FeedbackPreset[] = [];
    win.addEventListener(FEEDBACK_EVENT, (e) => seen.push((e as CustomEvent<FeedbackPreset>).detail));
    openFeedback({ kind: 'idea', body: 'Hello' });
    openFeedback();
    expect(seen).toEqual([{ kind: 'idea', body: 'Hello' }, {}]);
  });
  it('does nothing on the server', () => {
    vi.stubGlobal('window', undefined);
    expect(() => openFeedback({ kind: 'broken' })).not.toThrow();
  });
});
