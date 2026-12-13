import { describe, expect, it } from 'vitest';
import { buttonClass } from './button-style';

describe('buttonClass (decision 0072)', () => {
  it('defaults to a 44px blue primary pill', () => {
    const c = buttonClass();
    expect(c).toContain('bg-rink-100');
    expect(c).toContain('min-h-11');
    expect(c).toContain('rounded-full');
  });
  it('is never smaller than 44px, in either size', () => {
    for (const size of ['md', 'lg'] as const) expect(buttonClass({ size })).toMatch(/min-h-(11|12)/);
  });
  it('lg is 48px', () => expect(buttonClass({ size: 'lg' })).toContain('min-h-12'));
  it('destructive is outlined in the warning colour, never filled', () => {
    const c = buttonClass({ kind: 'destructive' });
    expect(c).toContain('border-warn-text');
    expect(c).not.toContain('bg-warn');
  });
  it('a text button has no horizontal size padding of its own beyond px-2', () => {
    const c = buttonClass({ kind: 'text' });
    expect(c.match(/px-\d/g)).toEqual(['px-2']);
  });
  it('block stretches to the container', () => expect(buttonClass({ block: true })).toContain('w-full'));
  it('every kind dims when disabled', () => {
    for (const kind of ['primary', 'secondary', 'accent', 'text', 'destructive'] as const) expect(buttonClass({ kind })).toContain('disabled:opacity-');
  });
});
