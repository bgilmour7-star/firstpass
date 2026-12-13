import { Tabs } from '@/components/ui/tabs';

/** Latest report / Over the season / Goals (decision 0030, part D). Page tabs (decision 0072): links, so each view has its own address. */
export function ProgressTabs({ active }: { active: 'report' | 'season' | 'goals' }) {
  return (
    <Tabs
      label="Progress views"
      current={active}
      tabs={[
        { id: 'report', href: '/progress', label: 'Latest report' },
        { id: 'season', href: '/progress/season', label: 'Over the season' },
        { id: 'goals', href: '/progress/goals', label: 'Goals' },
      ]}
    />
  );
}
