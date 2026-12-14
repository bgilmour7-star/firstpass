import Link from 'next/link';
import type { ReactNode } from 'react';

/**
 * Chip: a small pill you choose. Selected is always the filled ink pill.
 * - `href`: a filter that is a page (Drills' All / Favourites / ...). Marks the current one with aria-current.
 * - `clearHref`: a filter that is on, with a × that takes it off (the practices page's skill filter).
 * - `checked` + `onChange`: a yes/no choice you can have several of (the survey's age groups). A real checkbox.
 * Decision 0060: the only chip. It is not the read-only tag (that is a label, not a control).
 */
export function Chip(props: { href: string; on: boolean; children: ReactNode } | { clearHref: string; children: ReactNode } | { checked: boolean; onChange: (on: boolean) => void; children: ReactNode }) {
  if ('clearHref' in props) {
    // A filter that is on and can be taken off: the filled pill with a ×, a link that goes to the page without it.
    return (
      <Link href={props.clearHref} className="inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-full border border-ink-100 bg-ink-100 px-3.5 text-sm text-surface-100">
        {props.children}
        <span aria-hidden="true">×</span>
        <span className="sr-only">Remove this filter</span>
      </Link>
    );
  }
  if ('href' in props) {
    const { href, on, children } = props;
    return (
      <Link
        href={href}
        aria-current={on ? 'page' : undefined}
        className={`inline-flex min-h-9 items-center whitespace-nowrap rounded-full border px-3.5 text-sm ${on ? 'border-ink-100 bg-ink-100 text-surface-100' : 'border-border-100 text-ink-100 hover:bg-surface-200'}`}
      >
        {children}
      </Link>
    );
  }
  const { checked, onChange, children } = props;
  return (
    <label className={`inline-flex h-11 cursor-pointer items-center gap-2 rounded-full px-3.5 text-sm ${checked ? 'bg-ink-100 text-surface-100' : 'border border-border-200 hover:bg-surface-200'}`}>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="size-4 accent-[var(--rink-100)]" />
      {children}
    </label>
  );
}
