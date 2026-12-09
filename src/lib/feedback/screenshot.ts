// The optional picture of the screen (decision 0067). The sheet sends a small JPEG as a data URL; the server
// checks it really is one before it goes to the private bucket. Pure, so it has tests.
export const SCREENSHOT_MAX_BYTES = 1_200_000;
const PREFIX = 'data:image/jpeg;base64,';

/** The JPEG bytes inside a data URL, or null if it isn't a JPEG or is too big. */
export function parseScreenshot(dataUrl: unknown): Uint8Array | null {
  if (typeof dataUrl !== 'string' || !dataUrl.startsWith(PREFIX)) return null;
  const b64 = dataUrl.slice(PREFIX.length);
  if (b64.length === 0 || b64.length > Math.ceil((SCREENSHOT_MAX_BYTES * 4) / 3) + 4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(b64)) return null;
  const bytes = Uint8Array.from(Buffer.from(b64, 'base64'));
  if (bytes.length < 4 || bytes.length > SCREENSHOT_MAX_BYTES) return null;
  // A JPEG starts FF D8 FF and ends FF D9.
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff || bytes[bytes.length - 2] !== 0xff || bytes[bytes.length - 1] !== 0xd9) return null;
  return bytes;
}

/** The one place a picture lives: <her user id>/<feedback id>.jpg. */
export const screenshotPath = (userId: string, feedbackId: string) => `${userId}/${feedbackId}.jpg`;
