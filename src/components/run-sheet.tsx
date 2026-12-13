import { Rink } from '@/components/ds';
import { FORMAT_NAME, FormatIcon, LevelChips } from '@/components/drill-format';
import type { Drill } from '@/lib/drills/schema';
import { levelCount, levelOf } from '@/lib/drills/schema';
import { blockLevels, blockMinutes, clock, rotationToday, startTimes, unusedZones, zoneFor, ZONES, type Block, type Unit } from '@/lib/plans/schema';
import type { RinkDiagramProps } from '../../design-system/index';

// The printout (decision 0068): the whole practice on one page, so a coach never flips pages at the boards.
// Each block is one row: time, name, how it runs, the drill's subtitle, gear and a small diagram. Cues, full
// steps and whistle times are left out; the plan in the app has them.

type Model = Drill['groupModel'];

const TAG: Record<Model, string> = { basic: 'text-good-text', rotation: 'text-rink-100', stations: 'text-warn-text' };

function Tag({ model, children }: { model: Model; children: React.ReactNode }) {
  return (
    <span className={`ml-1.5 inline-flex items-center gap-1 rounded-full border border-current px-2 py-px align-[2px] text-[11px] font-medium ${TAG[model]}`}>
      <FormatIcon model={model} size={12} />
      {children}
    </span>
  );
}

/** All of the practice's gear, once each, in plan order. */
export function practiceGear(blocks: Block[], drills: Map<string, Drill>): string[] {
  const out: string[] = [];
  const add = (g?: string) => {
    if (g && g !== 'None' && !out.some((o) => o.toLowerCase() === g.toLowerCase())) out.push(g);
  };
  for (const b of blocks) {
    if (b.kind === 'drill' || b.kind === 'stations') add(drills.get(b.drillId)?.gear);
    if (b.kind === 'rotation') {
      if (b.drillId) add(drills.get(b.drillId)?.gear);
      else b.stations.forEach((s) => add(s.drillId ? drills.get(s.drillId)?.gear : undefined));
    }
  }
  return out;
}

function Thumb({ spec, title }: { spec?: RinkDiagramProps; title: string }) {
  if (!spec) return <div />;
  // Every diagram the same height, so the rows line up; a wide full-ice rink just sits narrower.
  return <Rink spec={spec} title={title} detail="print" className="h-[90px] w-[118px] [&_svg]:h-full! [&_svg]:w-full!" />;
}

const Gear = ({ drill }: { drill?: Drill }) => (drill && drill.gear !== 'None' ? <div className="text-ink-200">Gear: {drill.gear}</div> : null);

export function RunSheet({ blocks, startTime, units, drills }: { blocks: Block[]; startTime: string; units: Unit[]; drills: Map<string, Drill> }) {
  const gc = units.length;
  const times = startTimes(startTime, blocks, gc);
  return (
    <ol className="grid grid-cols-[58px_minmax(0,1fr)_118px] gap-x-3.5 border-t border-border-100 text-[13px] leading-[1.4]">
      {blocks.map((b, i) => {
        const time = (
          <div className="border-b border-border-100 py-[7px] font-mono text-sm">
            {clock(times[i])}
            <br />
            <span className="text-[11px] text-ink-200">{blockMinutes(b, gc)} min</span>
          </div>
        );
        const row = (body: React.ReactNode, thumb: React.ReactNode) => (
          <li key={b.id} className="contents break-inside-avoid">
            {time}
            <div className="min-w-0 border-b border-border-100 py-[7px]">{body}</div>
            <div className="border-b border-border-100 py-[7px]">{thumb}</div>
          </li>
        );
        const name = (text: string) => <b className="text-[15px]">{text}</b>;

        if (b.kind === 'activity')
          return row(
            <>
              {name(b.title)}
              {b.note && <div className="text-ink-200">{b.note}</div>}
            </>,
            null,
          );

        if (b.kind === 'drill') {
          const d = drills.get(b.drillId);
          if (!d) return row(<span className="text-ink-200">Drill to be chosen.</span>, null);
          const lv = blockLevels(d, b);
          const many = levelCount(d) > 1;
          return row(
            <>
              {name(d.funName)}
              <Tag model="basic">{FORMAT_NAME.basic}</Tag>
              {many && <LevelChips count={levelCount(d)} on={lv} className="ml-1.5 align-[1px]" />}
              <div>{d.plainName}</div>
              {many && (
                <ol className="mt-0.5 flex flex-col">
                  {lv.map((n) => {
                    const l = levelOf(d, n);
                    const adds = n > 1 && l.adds?.trim();
                    return (
                      <li key={n} className="grid grid-cols-[18px_minmax(0,1fr)]">
                        <span className="font-mono">{n}.</span>
                        <span>
                          <b className="font-semibold">{l.name.trim()}</b>
                          {adds ? ` \u2013 ${adds}` : ''}
                        </span>
                      </li>
                    );
                  })}
                </ol>
              )}
              <Gear drill={d} />
            </>,
            <Thumb spec={levelOf(d, lv[0]).diagram} title={d.funName} />,
          );
        }

        if (b.kind === 'stations') {
          const d = drills.get(b.drillId);
          if (!d) return row(<span className="text-ink-200">Drill to be chosen.</span>, null);
          const unused = unusedZones(d, units, b.zones);
          const who = (z: string) => units.filter((u, k) => zoneFor(d, u, b.zones, k) === z).map((u) => u.label).join(', ');
          const spec = { ...d.diagram, ...(d.diagram.stations?.layout === 'halfice' ? { unused, stations: { ...d.diagram.stations, groups: ZONES.map((z) => who(z) || '—') } } : {}) } as RinkDiagramProps;
          return row(
            <>
              {name(d.funName)}
              <Tag model="stations">{FORMAT_NAME.stations} · each group stays put</Tag>
              <div>{d.plainName}</div>
              <div className="mt-0.5 grid grid-cols-[20px_auto_minmax(0,1fr)] gap-x-2 gap-y-0.5">
                {(d.stations ?? [])
                  .filter((s) => who(s.station))
                  .map((s) => (
                    <div key={s.station} className="contents">
                      <b className="font-mono">{s.station}</b>
                      <span className="font-semibold">{who(s.station)}</span>
                      <span>{s.version}</span>
                    </div>
                  ))}
              </div>
              <Gear drill={d} />
            </>,
            <Thumb spec={spec} title={d.funName} />,
          );
        }

        // Rotation: each group starts at its own station, easiest group at the first.
        const { active, off } = rotationToday(b, gc);
        const rot = b.drillId ? drills.get(b.drillId) : undefined;
        const stations = rot
          ? (rot.zones ?? []).filter((z) => !off.includes(z.station)).map((z) => ({ station: z.station, name: z.name, gear: undefined as Drill | undefined }))
          : active.map((s) => {
              const sd = s.drillId ? drills.get(s.drillId) : undefined;
              return { station: s.station, name: sd?.funName ?? 'Drill to be chosen', gear: sd };
            });
        return row(
          <>
            {name(rot?.funName ?? FORMAT_NAME.rotation)}
            <Tag model="rotation">
              {stations.length > 1 ? `${FORMAT_NAME.rotation} · ${b.minutes} min a station` : `Together at one station · ${b.minutes} min`}
            </Tag>
            {rot && <div>{rot.plainName}</div>}
            <div className="mt-0.5 grid grid-cols-[20px_minmax(0,1fr)_auto] gap-x-2 gap-y-0.5">
              {stations.map((s, k) => (
                <div key={s.station} className="contents">
                  <b className="font-mono">{s.station}</b>
                  <span className="font-semibold">{s.name}</span>
                  <span className="text-ink-200">{stations.length > 1 && units[k] ? `${units[k].label} start here` : ''}</span>
                </div>
              ))}
            </div>
            {stations.length > 1 && <div className="text-ink-200">Every group does every station.</div>}
            {rot ? <Gear drill={rot} /> : stations.map((s) => <Gear key={s.station} drill={s.gear} />)}
          </>,
          rot ? <Thumb spec={{ ...rot.diagram, unused: ZONES.filter((z) => !stations.some((s) => s.station === z)) } as RinkDiagramProps} title={rot.funName} /> : null,
        );
      })}
    </ol>
  );
}
