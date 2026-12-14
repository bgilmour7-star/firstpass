import { requireAdmin } from '@/lib/auth';
import tokens from '../../../../design-system/tokens.json';
import { UI_REGISTRY } from '@/components/ui/registry';
import { rowCard } from '@/components/ui/row-card';
import { NextUpCard, nextUpDismiss } from '@/components/ui/next-up-card';
import { ProgressScale, MarksLegend, ScaleHeader } from '@/components/progress/marks';
import { Disclosure } from '@/components/progress/disclosure';
import { MinutesGrid } from '@/components/progress/minutes-grid';
import { StackedMinutes } from '@/components/progress/stacked-minutes';
import { StatusTag } from '@/components/progress/status-tag';
import { MinutesBar } from '@/components/progress/minutes-bar';
import { ButtonDemo, ChipDemo, SegmentedBlockDemo, SegmentedDemo, StepperDemo, TabsDemo } from './demos';

export const dynamic = 'force-dynamic';

// Admin → Design system (decision 0060): the system as the app uses it. Colours, type, spacing, radius
// and shadow come from design-system/tokens.json and render through the same CSS variables the screens use,
// so this page follows light/dark. The controls are the entries in src/components/ui/registry.ts, drawn by
// the real component, so a control that changes here changes everywhere.

type Pair = { light: string; dark: string };
type Colour = { name: string; value: Pair; usage: string };
type Plain = { name: string; value: number | string; usage: string };
type Shadow = { name: string; value: Pair; usage: string };
type Style = { name: string; font: string; weight: number; size: number; lineHeight: number; usage: string };

const colours = tokens.color.tokens as Colour[];
const styles = (tokens.type.groups as { name: string; styles: Style[] }[]).flatMap((g) => g.styles);
const fontOf = (name: string) => (name === 'IBM Plex Mono' ? 'var(--font-mono)' : name === 'Lexend' ? 'var(--font-body)' : 'var(--font-display)');

function Section({ id, title, note, children }: { id: string; title: string; note?: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <div>
        <h2 id={id} className="text-lg font-bold">
          {title}
        </h2>
        {note && <p className="max-w-3xl text-sm text-ink-200">{note}</p>}
      </div>
      {children}
    </section>
  );
}

export default async function DesignSystemPage() {
  await requireAdmin('/admin/design-system');
  return (
    <div className="flex flex-col gap-10">
      <div>
        <h1 className="text-2xl font-bold leading-8">Design system</h1>
        <p className="max-w-3xl text-sm text-ink-200">
          The code is the source of truth (decision 0060). Tokens live in <code className="font-mono text-xs">design-system/</code>, shared controls in{' '}
          <code className="font-mono text-xs">src/components/ui/</code>. A canvas starts from these and, when an iteration is liked, is published back here.
          Toggle your system theme to see light and dark.
        </p>
        <nav aria-label="On this page" className="mt-3 flex flex-wrap gap-2 text-sm">
          {[
            ['controls', 'Controls'],
            ['colour', 'Colour'],
            ['type', 'Type'],
            ['space', 'Spacing and radius'],
            ['shadow', 'Shadow and focus'],
          ].map(([id, label]) => (
            <a key={id} href={`#${id}`} className="rounded-full border border-border-200 px-3 py-1 hover:bg-surface-200">
              {label}
            </a>
          ))}
        </nav>
      </div>

      <Section id="controls" title="Controls" note={`${UI_REGISTRY.length} shared ${UI_REGISTRY.length === 1 ? 'control' : 'controls'} so far. Each is the only one of its kind: a new one is added here in the same PR as the control.`}>
        {UI_REGISTRY.map((e) => (
          <article key={e.name} className="flex flex-col gap-3 rounded-xl border border-border-100 p-4">
            <div>
              <h3 className="font-semibold">{e.name}</h3>
              <p className="text-sm text-ink-200">{e.use}</p>
              <p className="mt-1 text-xs text-ink-200">
                <code className="font-mono">{e.file}</code> · States: {e.states.join(', ')}
              </p>
            </div>
            {e.name === 'RowCard' && (
              <div className="grid gap-3 sm:grid-cols-3">
                {[
                  ['Rest', false, ''],
                  ['Hover (point at it)', false, ''],
                  ['Selected', true, ''],
                ].map(([label, selected]) => (
                  <div key={label as string} className="flex flex-col gap-1">
                    <span className="text-xs font-medium text-ink-200">{label as string}</span>
                    <div className={`rounded-xl p-3 ${rowCard(selected as boolean)}`}>
                      <p className="font-display text-lg font-bold leading-6">Skate School</p>
                      <p className="text-[13px] text-ink-200">Stance, bubbles, C-cuts</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
            {e.name === 'Button' && <ButtonDemo />}
            {e.name === 'Tabs' && <TabsDemo />}
            {e.name === 'Segmented' && (
              <div className="flex flex-col gap-4">
                <SegmentedDemo />
                <SegmentedBlockDemo />
              </div>
            )}
            {e.name === 'Chip' && <ChipDemo />}
            {e.name === 'Stepper' && <StepperDemo />}
            {e.name === 'Progress marks' && (
              <div className="flex max-w-xl flex-col gap-5">
                <MarksLegend goals levels />
                <ScaleHeader />
                <ProgressScale counts={[0, 1, 3, 2, 0]} score={3.2} noun="Skill groups" />
                <ProgressScale counts={[0, 1, 3, 2, 0]} score={3.2} goal={{ target: 4, expected: 3.4 }} noun="Skill groups" />
              </div>
            )}
            {e.name === 'Disclosure' && (
              <div className="max-w-xl">
                <Disclosure summary="Skill groups (3)">
                  <p className="text-[13px] text-ink-200">Balance and stance 3.0 · Edge control 3.5 · Gliding 2.5</p>
                </Disclosure>
              </div>
            )}
            {e.name === 'MinutesBar' && (
              <div className="flex max-w-xl flex-col gap-2">
                <MinutesBar minutes={0} max={90} label="0 minutes" />
                <MinutesBar minutes={35} max={90} label="35 minutes" />
                <MinutesBar minutes={90} max={90} label="90 minutes" />
              </div>
            )}
            {e.name === 'MinutesGrid' && (
              <div className="max-w-xl">
                <MinutesGrid
                  caption="Example drill minutes"
                  rows={['Skating', 'Shooting']}
                  columns={[
                    { key: '2026-09', label: 'Sep', values: { Skating: 40, Shooting: 0 } },
                    { key: '2026-10', label: 'Oct', values: null },
                    { key: '2026-11', label: 'Nov', values: { Skating: 85, Shooting: 30 } },
                    { key: '2026-12', label: 'Dec', values: { Skating: 20, Shooting: 55 } },
                  ]}
                />
              </div>
            )}
            {e.name === 'Status tag' && (
              <div>
                <StatusTag>Skipped at check-in</StatusTag>
              </div>
            )}
            {e.name === 'Stacked minutes' && (
              <div className="flex max-w-xl flex-col gap-3">
                <StackedMinutes bySkill={{ Skating: 20, 'Puck control': 10, Passing: 10, Shooting: 5, Checking: 0, 'Game sense': 15, 'Effort & fun': 5 }} />
                <StackedMinutes only="Shooting" bySkill={{ Skating: 20, 'Puck control': 10, Passing: 10, Shooting: 5, Checking: 0, 'Game sense': 15, 'Effort & fun': 5 }} />
              </div>
            )}
            {e.name === 'NextUpCard' && (
              <div className="flex max-w-3xl flex-col gap-3">
                <NextUpCard
                  title="First, how did Sunday go?"
                  line="About 20 seconds. It shapes this plan."
                  action={<span className="inline-flex h-12 items-center justify-center rounded-full bg-rink-100 px-7 text-[15px] font-semibold text-surface-100">Check in</span>}
                  dismiss={<span className={nextUpDismiss}>Skip</span>}
                />
                <p className="text-xs text-ink-200">The one way out is Skip, and it is final: the prompt never comes back, and what was skipped stays reachable where it lives. There is no Later.</p>
              </div>
            )}
          </article>
        ))}
      </Section>

      <Section id="colour" title="Colour" note="Swatches use the live variables, so they follow the theme. Hex values are light / dark.">
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {colours.map((c) => (
            <li key={c.name} className="flex gap-3 rounded-xl border border-border-100 p-3">
              <span aria-hidden="true" className="size-12 shrink-0 rounded-lg border border-border-100" style={{ background: `var(--${c.name})` }} />
              <div className="min-w-0">
                <p className="font-mono text-sm font-medium">{c.name}</p>
                <p className="font-mono text-xs text-ink-200">
                  {c.value.light} / {c.value.dark}
                </p>
                <p className="mt-1 text-xs text-ink-200">{c.usage}</p>
              </div>
            </li>
          ))}
        </ul>
      </Section>

      <Section id="type" title="Type" note={`${tokens.type.fonts.map((f) => f.name).join(', ')}.`}>
        <ul className="flex flex-col">
          {styles.map((s) => (
            <li key={s.name} className="grid gap-x-6 gap-y-1 border-t border-border-100 py-3 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
              <p style={{ fontFamily: fontOf(s.font), fontWeight: s.weight, fontSize: s.size, lineHeight: `${s.lineHeight}px` }}>Practice plan, Sat Dec 5</p>
              <div>
                <p className="font-mono text-xs">
                  {s.name} · {s.font} {s.weight} · {s.size}/{s.lineHeight}
                </p>
                <p className="text-xs text-ink-200">{s.usage}</p>
              </div>
            </li>
          ))}
        </ul>
      </Section>

      <Section id="space" title="Spacing and radius">
        <div className="grid gap-6 lg:grid-cols-2">
          <ul className="flex flex-col gap-2">
            {(tokens.spacing.tokens as Plain[]).map((t) => (
              <li key={t.name} className="grid grid-cols-[72px_44px_minmax(0,1fr)] items-center gap-3 text-sm">
                <span className="font-mono text-xs">{t.name}</span>
                <span className="font-mono text-xs text-ink-200">{t.value}px</span>
                <span className="flex items-center gap-3">
                  <span aria-hidden="true" className="h-3 shrink-0 rounded-sm bg-rink-100" style={{ width: Number(t.value) }} />
                  <span className="text-xs text-ink-200">{t.usage}</span>
                </span>
              </li>
            ))}
          </ul>
          <ul className="flex flex-col gap-3">
            {(tokens.radius.tokens as Plain[]).map((t) => (
              <li key={t.name} className="grid grid-cols-[72px_minmax(0,1fr)] items-center gap-3">
                <span aria-hidden="true" className="h-12 w-[72px] border-2 border-rink-100 bg-surface-200" style={{ borderRadius: `var(--${t.name})` }} />
                <span>
                  <span className="font-mono text-xs">
                    {t.name} · {t.value}px
                  </span>
                  <span className="block text-xs text-ink-200">{t.usage}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </Section>

      <Section id="shadow" title="Shadow and focus" note={tokens.shadow.note}>
        <ul className="grid gap-4 sm:grid-cols-3">
          {(tokens.shadow.tokens as Shadow[]).map((t) => (
            <li key={t.name} className="flex flex-col gap-2">
              <span aria-hidden="true" className="h-16 rounded-xl border border-border-100 bg-surface-100" style={{ boxShadow: t.value.light }} />
              <span className="font-mono text-xs">{t.name}</span>
              <span className="text-xs text-ink-200">{t.usage}</span>
            </li>
          ))}
        </ul>
        <div className="flex flex-col gap-2">
          <button type="button" className="w-fit rounded-full border-[1.5px] border-border-200 px-4 py-2 text-sm font-medium">
            Tab to me: the one focus ring
          </button>
          <p className="max-w-3xl text-xs text-ink-200">{tokens.focus.note}</p>
        </div>
      </Section>
    </div>
  );
}
