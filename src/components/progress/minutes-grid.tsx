'use client';

import Link from 'next/link';
import { useEffect, useRef } from 'react';

export type MinutesColumn = { key: string; label: string; /** Drill minutes by row for the month; null when no practice counted. */ values: Record<string, number> | null };

/**
 * Drill minutes by skill and month (decision 0076): one shared scale, so a darker cell is more minutes anywhere on the grid.
 * With `hrefBase`, a cell opens the practices page for that month and skill. Up to eight months (September to April) fit by scrolling sideways; the skill column stays put and the grid opens on the
 * latest months. A month with no counted practice shows a dash, never 0.
 */
export function MinutesGrid({ rows, columns, caption, hrefBase }: { rows: string[]; columns: MinutesColumn[]; caption: string; hrefBase?: string }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, [columns.length]);
  const max = Math.max(1, ...columns.flatMap((c) => (c.values ? rows.map((r) => c.values![r] ?? 0) : [])));
  return (
    <div ref={box} className="overflow-x-auto" tabIndex={0} role="region" aria-label={caption}>
      <table className="w-full border-separate border-spacing-0 text-[13px]">
        <thead>
          <tr>
            <th scope="col" className="sticky left-0 z-10 w-[112px] min-w-[112px] bg-surface-100 py-2 pr-2 text-left font-normal text-ink-200">
              <span className="sr-only">Skill</span>
            </th>
            {columns.map((c) => (
              <th key={c.key} scope="col" className="min-w-[64px] py-2 text-center font-mono text-xs font-normal text-ink-200">
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r}>
              <th scope="row" className="sticky left-0 z-10 h-11 min-w-[112px] border-t border-border-100 bg-surface-100 py-2 pr-2 text-left font-normal">
                {r}
              </th>
              {columns.map((c) => {
                const v = c.values ? (c.values[r] ?? 0) : null;
                return (
                  <td key={c.key} className="relative h-11 border-t border-border-100 text-center font-mono">
                    {v == null ? (
                      <span className="text-ink-200" role="img" aria-label="no practices counted">
                        —
                      </span>
                    ) : (
                      <>
                        <span aria-hidden="true" className="absolute inset-1 rounded-md bg-ink-200" style={{ opacity: v === 0 ? 0 : 0.08 + 0.32 * (v / max) }} />
                        {hrefBase ? (
                          <Link href={`${hrefBase}?month=${c.key}&skill=${encodeURIComponent(r)}`} className={`relative grid h-11 place-items-center ${v === 0 ? 'text-ink-200' : ''}`} aria-label={`${r}, ${c.label}: ${v} minutes. See the practices`}>
                            {v}
                          </Link>
                        ) : (
                          <span className={`relative ${v === 0 ? 'text-ink-200' : ''}`}>{v}</span>
                        )}
                      </>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
