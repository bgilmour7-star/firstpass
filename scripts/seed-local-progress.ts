// Seeds local mode (no Supabase) with a sample U7 team so every Progress screen renders:
// four scored months (Sep to Dec 2026), season goals, practices with drills and check-ins that
// skip some drills. Writes .local/app.json and .local/progress.json (both git-ignored).
// Usage: npm run seed:progress   (add --force to overwrite existing local files)
// Sample data only: team and group names, counts and ids. No names of children.

import { promises as fs } from 'node:fs';
import { join } from 'node:path';
import { readFileSync, readdirSync } from 'node:fs';
import { library } from '../src/lib/skills/library';
import { ATTRIBUTES, type Attribute } from '../src/lib/progress/levels';
import { groupLevelsFor } from '../src/lib/progress/group-levels';

const DIR = join(process.cwd(), '.local');
const TEAM_ID = 'seed-team';
const USER = 'local';
const MONTHS = ['2026-09', '2026-10', '2026-11', '2026-12'];

type DrillFile = { id: string; status: string; minutes: number; topics?: { topic: string; level: number }[] };
const drills: DrillFile[] = readdirSync(join(process.cwd(), 'content/drills'))
  .filter((f) => f.endsWith('.json'))
  .map((f) => JSON.parse(readFileSync(join(process.cwd(), 'content/drills', f), 'utf8')) as DrillFile)
  .filter((d) => d.status !== 'archived' && d.topics?.length);

const areaOfTopic = new Map(library.topics.map((t) => [t.id, t.area]));
const byArea = (a: Attribute) => drills.filter((d) => d.topics!.some((t) => areaOfTopic.get(t.topic) === a)).map((d) => d.id).sort();
const pool = Object.fromEntries(ATTRIBUTES.map((a) => [a, byArea(a)])) as Record<Attribute, string[]>;

// Which skills each month leans on (drives the minutes grid): the first area gets two drills.
const FOCUS: Record<string, Attribute[]> = {
  '2026-09': ['Skating', 'Skating', 'Puck control', 'Effort & fun'],
  '2026-10': ['Skating', 'Puck control', 'Passing', 'Effort & fun'],
  '2026-11': ['Puck control', 'Passing', 'Shooting', 'Game sense'],
  '2026-12': ['Checking', 'Skating', 'Shooting', 'Game sense'],
};
const DAYS: Record<string, number[]> = {
  '2026-09': [15, 17, 22, 24, 29],
  '2026-10': [1, 6, 8, 13, 15, 20, 22, 27, 29],
  '2026-11': [3, 5, 10, 12, 17, 19, 24, 26],
  '2026-12': [1, 3, 5, 8, 10, 12],
};

const pad = (n: number) => String(n).padStart(2, '0');
let seq = 0;
const practices: Record<string, unknown>[] = [];
const checkins: Record<string, unknown>[] = [];

for (const m of MONTHS) {
  for (const [i, day] of DAYS[m].entries()) {
    const id = `seed-p-${m}-${pad(day)}`;
    const date = `${m}-${pad(day)}`;
    const blocks: Record<string, unknown>[] = [{ id: `${id}-b0`, kind: 'activity', activity: 'free_skate', title: 'Free skate & hellos', minutes: 5, note: '' }];
    FOCUS[m].forEach((area, j) => {
      const list = pool[area];
      const drillId = list[(i * 3 + j * 5 + seq) % list.length];
      blocks.push({ id: `${id}-b${j + 1}`, kind: 'drill', drillId, minutes: 8 + ((i + j) % 3) * 2, levels: [1] });
    });
    blocks.push({ id: `${id}-bw`, kind: 'activity', activity: 'scrimmage', title: 'Small games', minutes: 10, note: '' });
    practices.push({ id, teamId: TEAM_ID, date, startTime: '17:30', minutes: 60, ice: 'half', status: 'done', blocks, attendance: null, type: 'skills' });
    seq++;
    // Check-ins: a few skipped drills, a couple of practices nobody checked in on.
    const skips = (m === '2026-12' && i === 3) || (m === '2026-11' && i === 2);
    if (!skips && (i + seq) % 5 === 4) continue;
    const marks = blocks
      .filter((b) => b.kind === 'drill')
      .map((b, k) => ({ key: b.id as string, drillId: b.drillId as string, rating: skips && k === (m === '2026-12' ? 0 : 2) ? ('skipped' as const) : k === 1 ? ('hit' as const) : ('ran' as const), reasons: [] as string[] }));
    checkins.push({ practiceId: id, teamId: TEAM_ID, userId: USER, editor: 'Coach', savedAt: `${date}T19:30:00.000Z`, overall: 'ok', steam: 'no', steamFrom: null, ready: [], note: '', marks });
  }
}
// An upcoming plan, not counted anywhere.
practices.push({ id: 'seed-p-next', teamId: TEAM_ID, date: '2026-12-15', startTime: '17:30', minutes: 60, ice: 'half', status: 'draft', blocks: [{ id: 'seed-n0', kind: 'drill', drillId: pool.Checking[0], minutes: 12, levels: [1] }], attendance: null, type: 'skills' });

const team = {
  id: TEAM_ID,
  name: 'Sample U7 Sharks',
  ageGroup: 'U7',
  groups: [
    { group: 'Eagles', skaters: 4 },
    { group: 'Bears', skaters: 4 },
    { group: 'Sharks', skaters: 4 },
  ],
  coachesOnIce: 3,
  practiceMinutes: 60,
  ice: 'half',
  newDrillsPerWeek: 2,
  gear: {},
  focus: ['Skating'],
  planning: 'auto',
  season: null,
  seasonStart: '2026-09-15',
  seasonEnd: '2027-04-30',
};

// Ratings: each group starts near a base and climbs a little each month.
const BASE: Record<Attribute, number> = { Skating: 2.1, 'Puck control': 1.6, Passing: 1.4, Shooting: 1.8, Checking: 1.2, 'Game sense': 1.5, 'Effort & fun': 3.0 };
// Spread so groups in one skill sit at different levels and the tiles show a shape.
const SPREAD = [-0.9, 0.6, 1.1, -0.4, 0.2, 0.9, -0.6];
const rounds = MONTHS.map((m, i) => ({ id: `seed-r-${m}`, teamId: TEAM_ID, month: `${m}-01`, openedAt: `${m}-02T15:00:00.000Z`, closedAt: i < MONTHS.length - 1 ? `${MONTHS[i + 1]}-01T15:00:00.000Z` : null, levelsVersion: groupLevelsFor('U7')?.version ?? 'U7', skaters: 12 }));
const scores = rounds.map((r, i) => {
  const ratings: Record<string, number> = {};
  library.topics.forEach((t, k) => {
    const v = BASE[t.area] + i * (t.area === 'Checking' ? 0.5 : 0.4) + SPREAD[k % SPREAD.length];
    ratings[t.id] = Math.max(1, Math.min(5, Math.round(v)));
  });
  return { roundId: r.id, teamId: TEAM_ID, userId: USER, answers: {}, ratings, done: Object.keys(ratings), noChange: [], seconds: 240, startedAt: r.openedAt, finishedAt: r.openedAt };
});

// Goals from the September baseline, to May 8. Effort & fun has none (no tick, no flag). Checking is set high so it reads behind.
const TARGET: Partial<Record<Attribute, number>> = { Skating: 4.5, 'Puck control': 4, Passing: 3.5, Shooting: 4, Checking: 3.5, 'Game sense': 3 };
function avg(r: Record<string, number>, a: Attribute) {
  const xs = library.topics.filter((t) => t.area === a).map((t) => r[t.id]);
  return Math.round((xs.reduce((s, n) => s + n, 0) / xs.length) * 10) / 10;
}
const goals = (Object.entries(TARGET) as [Attribute, number][]).map(([attribute, targetScore]) => ({
  id: `seed-g-${attribute.replace(/\W+/g, '-').toLowerCase()}`,
  teamId: TEAM_ID,
  attribute,
  target: null,
  targetScore,
  byDate: '2027-05-08',
  baselineRoundId: rounds[0].id,
  baselineScore: avg(scores[0].ratings, attribute),
  setAt: '2026-09-20T15:00:00.000Z',
  endedAt: null,
}));

async function main() {
  const force = process.argv.includes('--force');
  await fs.mkdir(DIR, { recursive: true });
  for (const f of ['app.json', 'progress.json']) {
    const exists = await fs.stat(join(DIR, f)).then(() => true, () => false);
    if (exists && !force) throw new Error(`.local/${f} exists. Run with --force to overwrite it.`);
  }
  const at = '2026-09-01T00:00:00.000Z';
  const app = { teams: [team], members: [{ teamId: TEAM_ID, userId: USER, role: 'head_coach', at }], practices, checkins };
  await fs.writeFile(join(DIR, 'app.json'), JSON.stringify(app, null, 2));
  await fs.writeFile(join(DIR, 'progress.json'), JSON.stringify({ rounds, scores, off: [], goals }, null, 2));
  console.log(`Seeded ${practices.length} practices, ${checkins.length} check-ins, ${rounds.length} rounds, ${goals.length} goals in .local/`);
}
main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
