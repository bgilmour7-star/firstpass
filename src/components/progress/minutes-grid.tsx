'use client';

import Link from 'next/link';
import { useEffect, useRef } from 'react';

export type MinutesColumn = { key: string; label: string; /** Drill minutes by row for the month; null when no practice counted. */ values: Record<string, number> | null; /** Rows where the skill was behind its goal pace that month: their bars are orange. */ warn?: Record<string, boolean> };

/**
 * Drill minutes by skill and month (decision 0076): a number and a bar in each cell, one shared scale for every bar. The latest month's bars are the darkest;
 * a bar is orange where that skill was behind its goal pace that month.
 * With `hrefBase`, a month heading opens that month's practices, a skill name opens the latest month for that skill, and a cell opens that month and skill. Up to eight months (September to April) fit by scrolling sideways; the skill column stays put and the grid opens on the
 * latest months. A month with no counted practice shows a dash, never 0.
 */
export function MinutesGrid({ rows, columns, caption, hrefBase }: { rows: string[]; columns: MinutesColumn[]; caption: string; hrefBase?: string }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, [columns.length]);
  const max = Math.max(1, ...columns.flatMap((c) => (c.values ? rows.map((r) => c.values![r] ?? 0) : [])));
  const latest = [...columns].reverse().find((c) => c.values)?.key ?? columns[columns.length - 1]?.key;
  return (
    <div ref={box} className="overflow-x-auto" tabIndex={0} role="region" aria-label={caption}>
      <table className="w-full border-separate border-spacing-0 text-[13px]">
        <thead>
          <tr>
            <th scope="col" className="sticky left-0 z-10 w-[124px] min-w-[124px] bg-surface-100 py-2 pr-2 text-left font-normal text-ink-200">
              <span className="sr-only">Skill</span>
            </th>
            {columns.map((c) => (
              <th key={c.key} scope="col" className="min-w-[64px] py-2 text-center font-mono text-xs font-normal text-ink-200">
                {hrefBase && c.values ? (
                  <Link href={`${hrefBase}?month=${c.key}`} className="inline-flex min-h-11 items-center text-rink-100 underline">
                    {c.label} ›
                  </Link>
                ) : (
                  c.label
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r}>
              <th scope="row" className="sticky left-0 z-10 h-12 min-w-[124px] border-t border-border-100 bg-surface-100 py-2 pr-2 text-left font-normal">
                {hrefBase && latest ? (
                  <Link href={`${hrefBase}?month=${latest}&skill=${encodeURIComponent(r)}`} className="inline-flex min-h-11 items-center text-rink-100">
                    {r} ›
                  </Link>
                ) : (
                  r
                )}
              </th>
              {columns.map((c) => {
                const v = c.values ? (c.values[r] ?? 0) : null;
                const bar = (
                  <span aria-hidden="true" className="mx-2 block h-1.5 rounded-full bg-surface-200">
                    <span className={`block h-full rounded-full ${c.warn?.[r] ? 'bg-warn-text/45' : c.key === latest ? 'bg-rink-100' : 'bg-rink-100/55'}`} style={{ width: `${v ? Math.max(4, Math.round((v / max) * 100)) : 0}%` }} />
                  </span>
                );
                return (
                  <td key={c.key} className="h-12 border-t border-border-100 text-center font-mono">
                    {v == null ? (
                      <span className="text-ink-200" role="img" aria-label="no practices counted">
                        —
                      </span>
                    ) : hrefBase ? (
                      <Link href={`${hrefBase}?month=${c.key}&skill=${encodeURIComponent(r)}`} className={`flex min-h-11 flex-col justify-center gap-1 ${v === 0 ? 'text-ink-200' : ''}`} aria-label={`${r}, ${c.label}: ${v} minutes${c.warn?.[r] ? ', behind goal pace' : ''}. See the practices`}>
                        {v}
                        {bar}
                      </Link>
                    ) : (
                      <span className={`flex flex-col gap-1 ${v === 0 ? 'text-ink-200' : ''}`}>
                        {v}
                        {bar}
                      </span>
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
