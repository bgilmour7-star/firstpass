'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { track } from '@/app/site-actions';
import { HUMAN } from '@/components/landing/visit-tracker';

// Measuring a shared plan link without the link itself: the path counted is "/p" (the token is the key to the
// plan, so it never leaves the page), the source is "plan-link", and a view only counts after a sign of a
// person (a tap, scroll or key), so chat apps unfurling the link don't. Same cookieless daily visitor hash as
// the landing page (decision 0019), counted as its own events so these visits don't join the landing funnel.
const PATH = '/p';
const SOURCE = 'plan-link';

export function PlanLinkTracker() {
  useEffect(() => {
    if (navigator.webdriver) return;
    let counted = false;
    const stop = () => HUMAN.forEach((e) => window.removeEventListener(e, count));
    function count(e: Event) {
      if (counted || !e.isTrusted) return;
      counted = true;
      stop();
      void track('plan_view', PATH, SOURCE);
    }
    HUMAN.forEach((e) => window.addEventListener(e, count, { passive: true }));
    return stop;
  }, []);
  return null;
}

/** The call to action under a shared plan: counted as plan_start, then on to sign-up. */
export function PlanStartLink({ className, children }: { className: string; children: React.ReactNode }) {
  return (
    <Link href="/signup" onClick={() => void track('plan_start', PATH, SOURCE)} className={className}>
      {children}
    </Link>
  );
}
