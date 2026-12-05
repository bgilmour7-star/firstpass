'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { nameMatches } from '@/lib/plans/drawer';
import { Chip } from '@/components/ui/chip';
import { AGE_GROUPS, EFFORT_LABEL, FORMAT_LABEL, GROUP_MODEL_LABEL, PART_LABEL } from '@/lib/drills/schema';
import type { DrillFacets } from '@/lib/drills/facets';
import { FILTER_NAME, NEEDS_LABEL, activeKeys, countWith, filtersToQuery, matchesFilters, type FilterKey, type Filters } from '@/lib/drills/review-filters';
import { library } from '@/lib/skills/library';

export type ReviewItem = { id: string; funName: string; plainName: string; facets: DrillFacets; card: React.ReactNode };
export type ReviewTab = { label: string; status: string | null; count: number; on: boolean };

type Option = { value: string; label: string };
type Group = { label?: string; options: Option[] };

const areas = [...new Set(library.topics.map((t) => t.area))];
const SOURCES = ['Hockey Canada U7', 'Hockey Canada U9', 'Hockey Canada, older ages', 'Coach request', 'Ours and others'];
/** The review list address for these filters, search text and status tab. */
function listHref(f: Filters, q: string, status: string | null): string {
  const p = filtersToQuery(f);
  if (q.trim()) p.set('q', q.trim());
  if (status) p.set('status', status);
  const s = p.toString();
  return `/admin/drills${s ? `?${s}` : ''}`;
}
const flat = (o: Record<string, string>): Group[] => [{ options: Object.entries(o).map(([value, label]) => ({ value, label })) }];

const CHOICES: Record<FilterKey, Group[]> = {
  area: [{ options: areas.map((a) => ({ value: a, label: a })) }],
  group: areas.map((a) => ({ label: a, options: library.topics.filter((t) => t.area === a).map((t) => ({ value: t.id, label: t.name })) })),
  skill: library.topics.map((t) => ({ label: `${t.area} · ${t.name}`, options: library.skills.filter((k) => k.topic === t.id).map((k) => ({ value: k.id, label: k.name })) })),
  age: [{ options: AGE_GROUPS.map((a) => ({ value: a, label: a })) }],
  part: flat(PART_LABEL),
  setup: flat(GROUP_MODEL_LABEL),
  effort: flat(EFFORT_LABEL),
  format: flat(FORMAT_LABEL),
  needs: flat(NEEDS_LABEL),
  source: [{ options: SOURCES.map((s) => ({ value: s, label: s })) }],
};
const ORDER: FilterKey[] = ['area', 'group', 'skill', 'needs', 'age', 'part', 'setup', 'effort', 'format', 'source'];

/**
 * The review list: name search, one row of filters, and the status tabs. Filters as you type,
 * inside whichever status tab is on. Each filter option says how many drills it would leave and
 * is greyed out when it would leave none. The filters live in the address, so a view can be
 * reloaded or shared. When two or fewer drills match, it offers to turn off the filter hiding the most.
 */
export function ReviewSearch({ items, tab, initialQ, initialFilters, status, tabs, empty }: { items: ReviewItem[]; tab: string | null; initialQ: string; initialFilters: Filters; status: string | null; tabs: ReviewTab[]; empty: React.ReactNode }) {
  const [q, setQ] = useState(initialQ);
  const [filters, setFilters] = useState<Filters>(initialFilters);
  const named = useMemo(() => items.filter((d) => nameMatches(d, q)), [items, q]);
  const shown = named.filter((d) => matchesFilters(d.facets, filters));
  const active = activeKeys(filters);
  const tabHref = (s: string | null) => listHref(filters, q, s);

  // Keep the address in step with the filters without asking the server again.
  useEffect(() => {
    window.history.replaceState(null, '', listHref(filters, q, status));
  }, [filters, status, q]);

  function set(k: FilterKey, v: string) {
    setFilters((f) => {
      const next = { ...f };
      if (v) next[k] = v;
      else delete next[k];
      if (!next.area && !next.group && !next.skill) delete next.main;
      return next;
    });
  }

  // When few drills match, which one filter would give the most back if it were off.
  const base = named.map((d) => d.facets);
  const hidden = shown.length <= 2 && active.length > 0 ? active.map((k) => ({ k, n: countWith(base, filters, k, '') })).sort((a, b) => b.n - a.n)[0] : null;

  return (
    <>
      <div className="flex flex-col gap-3">
        <input
          type="search"
          aria-label="Search drills"
          placeholder="Search drills"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="w-full rounded-md border border-border-100 bg-surface-100 px-3 py-2 text-[15px] leading-6 sm:max-w-sm"
        />
        <div role="group" aria-label="Filters" className="-mx-1 flex items-center gap-2 overflow-x-auto px-1 pb-1">
          {ORDER.map((k) => (
            <FilterSelect key={k} name={FILTER_NAME[k]} value={filters[k] ?? ''} groups={CHOICES[k]} count={(v) => countWith(base, filters, k, v)} onChange={(v) => set(k, v)} />
          ))}
          {(filters.area || filters.group || filters.skill) && (
            <div className="shrink-0 whitespace-nowrap">
              <Chip checked={!!filters.main} onChange={(on) => setFilters((f) => ({ ...f, main: on || undefined }))}>
                Main only
              </Chip>
            </div>
          )}
          {active.length > 0 && (
            <button type="button" onClick={() => setFilters({})} className="min-h-9 shrink-0 rounded-full px-3 text-sm font-semibold text-ink-100 underline underline-offset-2">
              Clear filters
            </button>
          )}
        </div>
        <nav aria-label="Filter by status" className="-mx-1 flex gap-1 overflow-x-auto px-1">
          {tabs.map((t) => (
            <Link
              key={t.label}
              href={tabHref(t.status)}
              aria-current={t.on ? 'page' : undefined}
              className={`inline-flex min-h-9 items-center gap-2 whitespace-nowrap rounded-full px-3.5 text-sm ${t.on ? 'bg-ink-100 text-surface-100' : 'text-ink-100 hover:bg-surface-200'}`}
            >
              {t.label}
              <span className="font-mono text-xs opacity-75">{t.count}</span>
            </Link>
          ))}
        </nav>
        {(active.length > 0 || q.trim()) && items.length > 0 && (
          <p role="status" className="text-sm text-ink-200">
            {shown.length} of {items.length} {tab ? `${tab.toLowerCase()} ` : ''}drills
            {hidden && hidden.n > shown.length && (
              <>
                {' · '}
                {hidden.n - shown.length} more without {FILTER_NAME[hidden.k].toLowerCase()}{' '}
                <button type="button" onClick={() => set(hidden.k, '')} className="font-semibold text-ink-100 underline underline-offset-2">
                  Turn it off
                </button>
              </>
            )}
          </p>
        )}
      </div>
      {items.length === 0 ? (
        empty
      ) : shown.length === 0 ? (
        <p className="rounded-md border border-dashed border-border-100 p-8 text-center text-sm text-ink-200">
          {q.trim() && active.length === 0 ? `No drill called “${q.trim()}”${tab ? ` in ${tab}` : ''}.` : 'No drills match these filters.'}
          {active.length > 0 && (
            <>
              {' '}
              <button type="button" onClick={() => setFilters({})} className="font-semibold text-ink-100 underline underline-offset-2">
                Clear filters
              </button>
            </>
          )}
          {tab && q.trim() && active.length === 0 && (
            <>
              {' '}
              <Link href={`/admin/drills?q=${encodeURIComponent(q.trim())}`} className="font-semibold text-ink-100 underline underline-offset-2">
                Search all drills
              </Link>
            </>
          )}
        </p>
      ) : (
        <ul className="grid gap-3">
          {shown.map((d) => (
            <li key={d.id}>{d.card}</li>
          ))}
        </ul>
      )}
    </>
  );
}

function FilterSelect({ name, value, groups, count, onChange }: { name: string; value: string; groups: Group[]; count: (v: string) => number; onChange: (v: string) => void }) {
  const opt = (o: Option) => {
    const n = count(o.value);
    return (
      <option key={o.value} value={o.value} disabled={n === 0 && o.value !== value}>
        {o.label} ({n})
      </option>
    );
  };
  return (
    <select
      aria-label={name}
      title={name}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={`min-h-9 max-w-56 shrink-0 rounded-full border px-3 text-sm [&_option]:bg-surface-100 [&_option]:text-ink-100 [&_optgroup]:bg-surface-100 [&_optgroup]:text-ink-100 ${value ? 'border-ink-100 bg-ink-100 font-medium text-surface-100' : 'border-border-100 bg-surface-100 text-ink-100 hover:bg-surface-200'}`}
    >
      <option value="">{name}</option>
      {groups.map((g, i) => (g.label ? <optgroup key={g.label + i} label={g.label}>{g.options.map(opt)}</optgroup> : g.options.map(opt)))}
    </select>
  );
}
