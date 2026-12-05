'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

// Admin pages each have their own item in the left nav, under the Admin heading (decision 0050).
// Emails pairs with Send, shown as tabs at the top. Conversions and Research draw their own tabs (with counts) on each of their pages.
// The other pages have no tabs.
const GROUPS = [
  [
    { href: '/admin/emails', label: 'All emails' },
    { href: '/admin/send', label: 'Send' },
  ],
];

const under = (path: string, href: string, exact = false) => path === href || (!exact && path.startsWith(`${href}/`));

export function AdminTabs() {
  const path = usePathname();
  const tabs = GROUPS.find((g) => g.some((t) => under(path, t.href, 'exact' in t)));
  if (!tabs) return null;
  return (
    <nav aria-label="This section" className="-mt-1 mb-6 flex gap-5 overflow-x-auto border-b border-border-100 text-sm">
      {tabs.map((t) => {
        const on = under(path, t.href, 'exact' in t);
        return (
          <Link
            key={t.href}
            href={t.href}
            aria-current={on ? 'page' : undefined}
            className={`-mb-px inline-flex min-h-11 shrink-0 items-center border-b-2 ${on ? 'border-ink-100 font-semibold text-ink-100' : 'border-transparent text-ink-200 hover:text-ink-100'}`}
          >
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
