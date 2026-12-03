/**
 * Skipped prompts. A skip is final: whoever skips a prompt is never asked about that same thing again.
 * It is saved per coach as `kind:ref`, where kind says what was asked and ref is the thing it was about.
 */
export type SkipKind = 'checkin' | 'score' | 'plan';
export type SkipSource = 'home' | 'plan';

export const SKIP_KINDS: SkipKind[] = ['checkin', 'score', 'plan'];
export const skipKey = (kind: SkipKind, ref: string) => `${kind}:${ref}`;
/** The refs skipped for one kind: practice ids for check-ins, round ids for scoring, ice time ids for planning. */
export const skippedRefs = (keys: string[], kind: SkipKind): Set<string> => new Set(keys.filter((k) => k.startsWith(`${kind}:`)).map((k) => k.slice(kind.length + 1)));
