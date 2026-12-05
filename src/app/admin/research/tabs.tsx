import { SectionTabs } from '../conversions/parts';
import type { Discovery } from './load';

/** Answers, Themes and Calls and gift cards, with a count beside each (mock “Research”). */
export function ResearchTabs({ active, d, themes }: { active: 'answers' | 'themes' | 'calls'; d: Pick<Discovery, 'responses'>; themes: number }) {
  return (
    <SectionTabs
      label="Research views"
      active={active}
      items={[
        { key: 'answers', label: 'Answers', href: '/admin/research', count: d.responses.length },
        { key: 'themes', label: 'Themes', href: '/admin/research/themes', count: themes },
        { key: 'calls', label: 'Calls and gift cards', href: '/admin/research/calls', count: d.responses.filter((r) => r.wantsCall && !r.readOnly && r.callStatus !== 'none').length },
      ]}
    />
  );
}
