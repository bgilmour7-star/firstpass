import { describe, expect, it } from 'vitest';
import { BOOKING_URL } from './booking';

describe('BOOKING_URL', () => {
  it('is a secure Google Calendar appointment link', () => {
    const u = new URL(BOOKING_URL);
    expect(u.protocol).toBe('https:');
    expect(u.hostname).toBe('calendar.app.google');
  });
});
