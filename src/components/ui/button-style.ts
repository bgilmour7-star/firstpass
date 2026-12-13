/**
 * Button looks (decision 0072). One function so a link, a button and a form submit all draw the same pill.
 * Kinds: primary (the one thing to do here, one per screen), secondary (everything else), accent (the sparing
 * whistle-orange use), text (navigation that reads as a link), destructive (outline in the warning colour, never filled).
 * Sizes: md is 44px, the default and the phone minimum; lg is 48px, for the one main action of a screen or dialog;
 * compact is 40px, for toolbars and dense rows where 44px breaks the layout (plan bar, chip rows). Never for the one main action.
 * Quiet is the low-key dismiss next to a primary ("Keep as is", "Not yet"): grey text, no border, a fill on hover.
 */
export type ButtonKind = 'primary' | 'secondary' | 'accent' | 'text' | 'quiet' | 'destructive';
export type ButtonSize = 'compact' | 'md' | 'lg';

const BASE = 'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full font-semibold disabled:cursor-not-allowed disabled:opacity-[var(--opacity-disabled)] aria-disabled:cursor-not-allowed aria-disabled:opacity-[var(--opacity-disabled)]';

const KIND: Record<ButtonKind, string> = {
  primary: 'bg-rink-100 text-surface-100 hover:bg-rink-200',
  secondary: 'border border-border-200 text-ink-100 hover:bg-surface-200',
  accent: 'bg-whistle-100 text-surface-100 hover:opacity-90',
  quiet: 'px-4 font-medium text-ink-200 hover:bg-surface-200 hover:text-ink-100',
  text: 'px-2 font-medium text-rink-100 underline-offset-2 hover:text-rink-200 hover:underline',
  destructive: 'border border-warn-text text-warn-text hover:bg-surface-200',
};

const SIZE: Record<ButtonSize, string> = {
  compact: 'min-h-10 px-3.5 text-[13px]',
  md: 'min-h-11 px-5 text-sm',
  lg: 'min-h-12 px-7 text-[15px]',
};

export function buttonClass({ kind = 'primary', size = 'md', block = false }: { kind?: ButtonKind; size?: ButtonSize; block?: boolean } = {}): string {
  // A text button keeps its own padding, so only the height comes from the size.
  const size_ = kind === 'text' || kind === 'quiet' ? SIZE[size].replace(/ px-\d+(\.\d+)?/, '') : SIZE[size];
  return [BASE, KIND[kind], size_, block ? 'w-full' : ''].filter(Boolean).join(' ');
}
