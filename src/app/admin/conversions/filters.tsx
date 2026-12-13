'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { buttonClass } from '@/components/ui/button-style';

// Filter pills for Admin → Conversions (mock “Accounts-filtered”). A pill shows its name and a count badge, never the chosen
// values; the applied row under the pills names them. The popover is a checkbox list (a radio list when `single`), with a
// count per option, a search box over 8 options, Escape to close with focus back on the pill, and 44px rows.
export type Option = { value: string; label: string; count?: number };

export function FilterPill({ label, param, options, selected, base, current, single, display, applyNow }: { label: string; param: string; options: Option[]; selected: string[]; base: string; current: Record<string, string>; single?: boolean; display?: string; applyNow?: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pick, setPick] = useState<string[]>(selected);
  const [find, setFind] = useState('');
  const btn = useRef<HTMLButtonElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const id = useId();

  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node) && !btn.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', away);
    return () => document.removeEventListener('mousedown', away);
  }, [open]);

  const go = (values: string[]) => {
    const qs = new URLSearchParams(current);
    qs.delete('stuck');
    if (values.length) qs.set(param, values.join(','));
    else qs.delete(param);
    const s = qs.toString();
    setOpen(false);
    router.push(`${base}${s ? `?${s}` : ''}`);
  };
  const close = () => {
    setOpen(false);
    btn.current?.focus();
  };
  const shown = options.filter((o) => o.label.toLowerCase().includes(find.trim().toLowerCase()));
  const on = selected.length > 0;

  return (
    <div className="relative">
      <button
        ref={btn}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => {
          setPick(selected);
          setOpen((o) => !o);
        }}
        className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm ${on ? 'border-rink-100 bg-surface-200 font-semibold' : 'border-border-200 bg-surface-100'}`}
      >
        <span className="text-ink-200">{label}</span>
        <span className="font-medium">{display ?? (on ? <span className="rounded-full bg-ink-100 px-2 py-0.5 font-mono text-xs text-surface-100">{selected.length}</span> : 'Any')}</span>
        <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="m2.5 4.5 3.5 3.5 3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>
      {open && (
        <div
          ref={box}
          id={id}
          role="dialog"
          aria-label={label}
          onKeyDown={(e) => e.key === 'Escape' && (e.stopPropagation(), close())}
          className="absolute left-0 top-full z-20 mt-2 flex w-72 max-w-[85vw] flex-col gap-1 rounded-xl border border-border-200 bg-surface-100 p-2 shadow-lg"
        >
          {options.length > 8 && (
            <input autoFocus aria-label={`Search ${label}`} value={find} onChange={(e) => setFind(e.target.value)} placeholder="Search" className="mb-1 min-h-11 rounded-lg border border-border-100 bg-surface-100 px-3 text-sm" />
          )}
          <ul className="flex max-h-72 flex-col overflow-y-auto">
            {shown.map((o) => {
              const checked = pick.includes(o.value);
              return (
                <li key={o.value}>
                  <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-3 text-sm hover:bg-surface-200">
                    <input
                      type={single ? 'radio' : 'checkbox'}
                      name={id}
                      checked={checked}
                      autoFocus={!options.length || (options.length <= 8 && o === shown[0])}
                      onChange={() => {
                        const next = single ? [o.value] : checked ? pick.filter((v) => v !== o.value) : [...pick, o.value];
                        setPick(next);
                        if (applyNow) go(next);
                      }}
                      className="size-4"
                    />
                    <span className="flex-1">{o.label}</span>
                    {o.count !== undefined && <span className="font-mono text-xs text-ink-200">{o.count}</span>}
                  </label>
                </li>
              );
            })}
            {shown.length === 0 && <li className="px-3 py-3 text-sm text-ink-200">Nothing matches.</li>}
          </ul>
          {!applyNow && (
            <div className="flex items-center justify-between gap-2 border-t border-border-100 pt-2">
              <span className="px-3 text-[13px] text-ink-200">{pick.length} selected</span>
              <span className="flex gap-1">
                <button type="button" onClick={() => go([])} className={buttonClass({ kind: 'quiet' })}>Clear</button>
                <button type="button" onClick={() => go(pick)} className="min-h-11 rounded-full bg-ink-100 px-4 text-sm font-medium text-surface-100">Apply</button>
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
