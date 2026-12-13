import Link from 'next/link';

/**
 * Tabs (decision 0072): page tabs. Move between sibling pages of one section (Progress: Latest report, Over the
 * season, Goals). An underline, not pills, so they never read as buttons. Each tab is a link, and the current one
 * carries aria-current. To switch the view of the same content in place, use Segmented instead.
 */
export function Tabs({ label, tabs, current, className = '' }: { label: string; tabs: readonly { id: string; href: string; label: string; count?: number }[]; current: string; className?: string }) {
  return (
    <nav aria-label={label} className={`flex gap-5 overflow-x-auto border-b border-border-100 text-sm ${className}`.trim()}>
      {tabs.map((t) => {
        const on = t.id === current;
        return (
          <Link
            key={t.id}
            href={t.href}
            aria-current={on ? 'page' : undefined}
            className={`-mb-px inline-flex min-h-11 shrink-0 items-center gap-1.5 border-b-2 ${on ? 'border-ink-100 font-semibold text-ink-100' : 'border-transparent text-ink-200 hover:text-ink-100'}`}
          >
            {t.label}
            {t.count !== undefined && <span className="font-mono text-xs text-ink-200">{t.count}</span>}
          </Link>
        );
      })}
    </nav>
  );
}
