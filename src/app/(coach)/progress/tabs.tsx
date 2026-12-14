import { LinkButton } from '@/components/ui/button';
import { Tabs } from '@/components/ui/tabs';

export type ProgressTab = 'monthly' | 'season';

/**
 * The top of every Progress page (decision 0076): the title, one page-level goals button, then Monthly | Season.
 * Page tabs (decision 0072) are links, so each view has its own address. The head coach edits goals from either tab;
 * the other coaches get "See goals", which takes them to Season (hidden once they're already there).
 */
export function ProgressTop({ active, isHead, showGoals = true, month }: { active: ProgressTab; isHead: boolean; showGoals?: boolean; month?: string }) {
  // An older month keeps its month while the sheet is open, so closing it returns to the same report.
  const edit = active === 'season' ? '/progress/season?edit=1' : `/progress?${month ? `month=${month}&` : ''}edit=1`;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-[32px] font-bold leading-tight">Progress</h1>
        {showGoals &&
          (isHead ? (
            <LinkButton href={edit} kind="secondary">
              Edit goals
            </LinkButton>
          ) : (
            active === 'monthly' && (
              <LinkButton href="/progress/season" kind="secondary">
                See goals
              </LinkButton>
            )
          ))}
      </div>
      <Tabs
        label="Progress views"
        current={active}
        tabs={[
          { id: 'monthly', href: '/progress', label: 'Monthly' },
          { id: 'season', href: '/progress/season', label: 'Season' },
        ]}
      />
    </div>
  );
}
