import { describe, expect, it } from 'vitest';
import { SCREENSHOT_MAX_BYTES, parseScreenshot, screenshotPath } from './screenshot';

const jpeg = (n = 20) => {
  const b = new Uint8Array(n).fill(7);
  b.set([0xff, 0xd8, 0xff], 0);
  b.set([0xff, 0xd9], n - 2);
  return `data:image/jpeg;base64,${Buffer.from(b).toString('base64')}`;
};

describe('parseScreenshot', () => {
  it('accepts a small JPEG', () => {
    const r = parseScreenshot(jpeg());
    expect(r?.length).toBe(20);
  });
  it('refuses other types, bad base64, empty and non-strings', () => {
    expect(parseScreenshot(jpeg().replace('image/jpeg', 'image/png'))).toBeNull();
    expect(parseScreenshot('data:image/jpeg;base64,')).toBeNull();
    expect(parseScreenshot('data:image/jpeg;base64,@@@@')).toBeNull();
    expect(parseScreenshot(42)).toBeNull();
    expect(parseScreenshot(undefined)).toBeNull();
  });
  it('refuses bytes that are not a JPEG (an HTML page in a JPEG data URL)', () => {
    expect(parseScreenshot(`data:image/jpeg;base64,${Buffer.from('<script>alert(1)</script>').toString('base64')}`)).toBeNull();
  });
  it('refuses a truncated JPEG and one over the size limit', () => {
    const b = new Uint8Array(20).fill(7);
    b.set([0xff, 0xd8, 0xff], 0);
    expect(parseScreenshot(`data:image/jpeg;base64,${Buffer.from(b).toString('base64')}`)).toBeNull();
    expect(parseScreenshot(jpeg(SCREENSHOT_MAX_BYTES + 10))).toBeNull();
  });
});

describe('screenshotPath', () => {
  it('is under her own folder', () => {
    expect(screenshotPath('u1', 'f1')).toBe('u1/f1.jpg');
  });
});
