import { Rink } from '@/components/ds';
import { FORMAT_NAME } from '@/components/drill-format';
import type { Drill } from '@/lib/drills/schema';
import { levelCount, levelOf } from '@/lib/drills/schema';
import { blockLevels, blockMinutes, clock, levelMinutes, rotationToday, startTimes, unusedZones, zoneFor, ZONES, type Block, type Unit } from '@/lib/plans/schema';
import type { RinkDiagramProps } from '../../design-system/index';

// Read-only plan in time order, adapted to today's groups. 'print' is the rink printout (coach notes and
// station coaches included). 'link' is the shared plan: the same detail for co-coaches and parents, stacked
// on a phone, and without the free-text notes and coach names a coach typed. 'parent' is the short summary.

type Mode = 'print' | 'link' | 'parent';

/** Print and link show the drill detail; only print shows what a coach typed. */
const detailed = (mode: Mode) => mode !== 'parent';
const cols = (mode: Mode) => (mode === 'link' ? 'grid grid-cols-1 items-start gap-3 sm:grid-cols-[minmax(0,1fr)_220px]' : 'grid grid-cols-[minmax(0,1fr)_220px] items-start gap-3');

export function PlanView({ blocks, startTime, units, drills, mode }: { blocks: Block[]; startTime: string; units: Unit[]; drills: Map<string, Drill>; mode: Mode }) {
  const gc = units.length;
  const times = startTimes(startTime, blocks, gc);
  return (
    <ol className="flex flex-col">
      {blocks.map((b, i) => (
        <li key={b.id} className="grid grid-cols-[52px_minmax(0,1fr)] gap-3 border-t-2 border-ink-100 py-3 break-inside-avoid">
          <div className="flex flex-col">
            <span className="font-mono text-[15px] font-medium">{clock(times[i])}</span>
            <span className="font-mono text-xs text-ink-200">{blockMinutes(b, gc)} min</span>
          </div>
          <div className="min-w-0">
            {b.kind === 'activity' && (
              <div>
                <h3 className="font-display text-lg font-bold">{b.title}</h3>
                {b.note && mode === 'print' && <p className="text-[15px]">{b.note}</p>}
              </div>
            )}
            {b.kind === 'drill' && <DrillBlock drill={drills.get(b.drillId)} level={blockLevels(drills.get(b.drillId), b)[0]} mode={mode} />}
            {b.kind === 'drill' && drills.get(b.drillId) && levelCount(drills.get(b.drillId)!) > 1
              ? (() => {
                  const d = drills.get(b.drillId)!;
                  const lv = blockLevels(d, b);
                  const mins = levelMinutes(b.minutes, lv.length);
                  return (
                    <ol className="mt-1 flex flex-col gap-3 text-[15px]">
                      {lv.map((n, i) => {
                        const l = levelOf(d, n);
                        return (
                          <li key={n} className={detailed(mode) && i > 0 ? cols(mode) : ''}>
                            <p>
                              <span className="font-mono">{mins[i]} min</span> · <b>Level {l.n}: {l.name}</b>
                              {l.adds && detailed(mode) ? <span className="text-ink-200"> ({l.adds})</span> : null}
                            </p>
                            {detailed(mode) && i > 0 ? <Rink spec={l.diagram} title={`${d.funName} level ${l.n}`} detail="print" /> : null}
                          </li>
                        );
                      })}
                    </ol>
                  );
                })()
              : null}
            {b.kind === 'stations' && <StationsView block={b} drill={drills.get(b.drillId)} units={units} mode={mode} />}
            {b.kind === 'rotation' && <RotationView block={b} drills={drills} gc={gc} mode={mode} />}
          </div>
        </li>
      ))}
    </ol>
  );
}

function StationsView({ block, drill, units, mode }: { block: Extract<Block, { kind: 'stations' }>; drill?: Drill; units: Unit[]; mode: Mode }) {
  if (!drill) return <p className="text-[15px] text-ink-200">Drill to be chosen.</p>;
  const unused = unusedZones(drill, units, block.zones);
  const who = (z: string) => units.filter((u, i) => zoneFor(drill, u, block.zones, i) === z).map((u) => u.label).join(', ');
  if (mode === 'parent')
    return (
      <div>
        <h4 className="font-display text-lg font-bold">{drill.funName}</h4>
        <p className="text-[15px] text-ink-200">{drill.plainName}. Each group plays at its own station.</p>
      </div>
    );
  const spec = { ...drill.diagram, ...(drill.diagram.stations?.layout === 'halfice' ? { unused, stations: { ...drill.diagram.stations, groups: ZONES.map((z) => who(z) || '—') } } : {}) } as RinkDiagramProps;
  return (
    <div className={cols(mode)}>
      <div className="min-w-0">
        <h4 className="font-display text-lg font-bold">{drill.funName}</h4>
        <ul className="flex flex-col text-[15px]">
          {(drill.stations ?? []).map((s) => (
            <li key={s.station} className={`border-t border-border-100 py-1 ${unused.includes(s.station) ? 'text-ink-200' : ''}`}>
              <b className="font-mono">{s.station}</b> · {who(s.station) ? <b>{who(s.station)}</b> : 'Not used today'} {who(s.station) && `· ${s.version}`}
            </li>
          ))}
        </ul>
        <p className="text-[15px] font-semibold">“{drill.cues[0]}”</p>
      </div>
      <Rink spec={spec} title={drill.funName} detail="print" />
    </div>
  );
}

function RotationView({ block, drills, gc, mode }: { block: Extract<Block, { kind: 'rotation' }>; drills: Map<string, Drill>; gc: number; mode: Mode }) {
  const { active, off } = rotationToday(block, gc);
  const rot = block.drillId ? drills.get(block.drillId) : undefined;
  const intro =
    mode === 'parent'
      ? active.length === 1
        ? `Everyone together in one zone, ${block.minutes} minutes.`
        : `Kids rotate through ${active.length} zones in their groups, ${block.minutes} minutes each.`
      : active.length === 1
        ? `One zone, ${block.minutes} min. Everyone together.`
        : `${active.length} zones, ${block.minutes} min each. Everyone does every zone; whistle every ${block.minutes} min.`;
  if (rot) {
    const used = rot.zones?.filter((z) => !off.includes(z.station)) ?? [];
    return (
      <div className="flex flex-col gap-2">
        <h3 className="font-display text-lg font-bold">{rot.funName}</h3>
        <p className="text-[15px] text-ink-200">{intro}</p>
        <div className={detailed(mode) ? cols(mode) : ''}>
          <ul className="flex flex-col">
            {used.map((z) => (
              <li key={z.station} className="grid grid-cols-[26px_minmax(0,1fr)] gap-2 border-t border-border-100 py-2 break-inside-avoid">
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-ink-100 font-mono text-xs text-surface-100">{z.station}</span>
                <div className="text-[15px]">
                  <b>{z.name}</b>
                  {detailed(mode) && (
                    <>
                      <p>{z.how}</p>
                      <p className="font-semibold">“{z.cue}”</p>
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>
          {detailed(mode) && <Rink spec={{ ...rot.diagram, unused: ZONES.filter((z) => !used.some((u) => u.station === z)) } as RinkDiagramProps} title={rot.funName} detail="print" />}
        </div>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-2">
      <h3 className="font-display text-lg font-bold">{FORMAT_NAME.rotation}</h3>
      <p className="text-[15px] text-ink-200">{intro}</p>
      <ul className="flex flex-col">
        {active.map((s) => (
          <li key={s.station} className="grid grid-cols-[26px_minmax(0,1fr)] gap-2 border-t border-border-100 py-2 break-inside-avoid">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-ink-100 font-mono text-xs text-surface-100">{s.station}</span>
            <div>
              <DrillBlock drill={s.drillId ? drills.get(s.drillId) : undefined} mode={mode} small />
              {mode === 'print' && s.coach && <p className="text-sm text-ink-200">{s.coach}</p>}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function DrillBlock({ drill, level = 1, mode, small }: { drill?: Drill; level?: number; mode: Mode; small?: boolean }) {
  if (!drill) return <p className="text-[15px] text-ink-200">Drill to be chosen.</p>;
  if (mode === 'parent')
    return (
      <div>
        <h4 className={`font-display font-bold ${small ? 'text-base' : 'text-lg'}`}>{drill.funName}</h4>
        <p className="text-[15px] text-ink-200">{drill.plainName}</p>
      </div>
    );
  return (
    <div className={cols(mode)}>
      <div className="min-w-0">
        <h4 className={`font-display font-bold ${small ? 'text-base' : 'text-lg'}`}>{drill.funName}</h4>
        <p className="text-[15px]">{drill.steps.join(' ')}</p>
        <p className="text-[15px] font-semibold">“{drill.cues[0]}”</p>
        {drill.gear !== 'None' && <p className="text-sm text-ink-200">Gear: {drill.gear}</p>}
      </div>
      <Rink spec={levelOf(drill, level).diagram} title={drill.funName} detail="print" />
    </div>
  );
}
