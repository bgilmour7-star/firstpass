// Level descriptions per skill group (topic) per age group (decision 0063). One line per level 1..5, written for
// coaches: something you can see on the ice. Level 5 is "Ahead of U7". Keyed by topic id, so a topic can be renamed.
// U7 is a first draft that a coach still needs to read. A team sees ratings only when its age group has a set here.

export type GroupLevelLines = readonly [string, string, string, string, string];
export type GroupLevelSet = {
  ageGroup: string;
  version: string;
  lines: Record<string, GroupLevelLines>;
};

export const U7_GROUPS: GroupLevelSet = {
  ageGroup: 'U7',
  version: 'U7-groups-2026-12-03',
  lines: {
    // Balance and stance
    tp_smb857: [
      'Stands only with help, wobbles, and falls often',
      'Gets up alone after a fall, marches on skates, takes side steps',
      'Stands in a ready stance with knees bent and skates an obstacle course without falling',
      'Stays balanced while moving, bends and rises smoothly, and falls safely when it happens',
      'Ahead of U7: steady on one foot and moves through traffic without losing balance',
    ],
    // Edge control
    tp_zt8yhy: [
      'Skates flat-footed with no lean',
      'Leans a little into a curve while gliding on two feet',
      'Skates a circle on the outside edge and a figure 8 on the inside edge, leaning into it',
      'Skates backward figure 8s on the inside edge and holds an edge through a full circle',
      'Ahead of U7: switches between inside and outside edges smoothly, on one foot',
    ],
    // Gliding
    tp_a2hdjn: [
      'Glides a short way on two skates, mostly with help',
      'Glides on two skates with arms out or pumping, and stays up',
      'Glides on one skate with a bent knee, steady for a few seconds',
      'Glides a long way on one skate, either foot, in a low stance',
      'Ahead of U7: glides low on either foot, far, and keeps it going into a turn',
    ],
    // Striding
    tp_3nz9kv: [
      'Walks or shuffles on skates and does not push yet',
      'Scoots, T-pushes and does forward C-cuts, slowly',
      'Strides with alternating C-cuts and glides between pushes',
      'Strides with power and a long glide, keeping balance at speed',
      'Ahead of U7: quick starts and fast, full strides',
    ],
    // Stopping
    tp_v7k2kq: [
      'Does not stop on purpose: slows by dragging feet or using the boards',
      'Slows with a wide snowplow shape but not always in control',
      'Snowplow stops in control, one way',
      'Hockey stops one way',
      'Ahead of U7: Hockey stops both ways',
    ],
    // Turning, pivots and crossovers
    tp_snavtk: [
      'Turns only in wide arcs, or stops to turn',
      'Turns one way slowly and wide',
      'Turns both ways, glide turns and tight turns, slowly',
      'Forward crossovers one way',
      'Ahead of U7: Forward crossovers both ways at speed',
    ],
    // Backward skating
    tp_k3886z: [
      'Does not skate backward; turns around instead',
      'Shuffles backward a step or two, usually holding on to something',
      'Backward stance, walks backward without falling',
      'Strides backward a few in a row',
      'Ahead of U7: backward C-cuts and a backward glide on one foot',
    ],
    // Stationary puck control
    tp_hztmv6: [
      'Stick is often off the ice; touches the puck now and then',
      'Takes the puckhandling stance and moves the puck with the blade, losing it often',
      'Stickhandles standing still: side to side, in front and on both sides',
      'Stickhandles with hands together and wide, and a figure 8, looking up sometimes',
      'Ahead of U7: stickhandles with quick hands and eyes up, with moves like the toe drag',
    ],
    // Moving puck control
    tp_h479ec: [
      'Stick is often off the ice; the puck is left behind',
      'Pushes the puck ahead while skating slowly, loses it often',
      'Starts with the puck and carries it at a steady skate, eyes on the puck',
      'Carries in open ice and turns with the puck, sometimes looking up',
      'Ahead of U7: carries the puck at speed, head up, and can get around someone',
    ],
    // Passing and receiving
    tp_d3tzfp: [
      'Not passing yet: hits the puck anywhere',
      'Pushes the puck to a partner standing close; sometimes stops a pass',
      'Passes forehand to a standing partner a few sticks away; stops most passes with the stick',
      'Passes and receives while moving slowly, forehand and backhand, in a drill',
      'Ahead of U7: passes to a moving teammate, banks passes off the boards, and looks to pass in games',
    ],
    // Shots
    tp_emyp3p: [
      'Swings at the puck; it rarely goes toward the net',
      'Pushes the puck at the net from close, standing still',
      'Shoots a forehand sweep from a stop and reaches the net from the dots',
      'Shoots while moving, shoots backhand, and sometimes lifts it off the ice',
      'Ahead of U7: lifts it most times, shoots in stride, aims for a spot',
    ],
    // Stick checks
    tp_b2wbwn: [
      'Swings the stick at the puck carrier, or keeps away',
      'Reaches for the puck with the stick, often high or too hard',
      'Keeps the stick low and presses or lifts a standing player’s stick, no contact',
      'Poke checks or sweep checks a skater with the stick on the ice, and recovers loose pucks',
      'Ahead of U7: takes the puck with a stick check while skating and keeps it',
    ],
    // Winning the puck
    tp_swwby3: [
      'Waits for the puck to come to them and stays away from the boards',
      'Goes toward a loose puck but loses it or gives up',
      'Reaches a loose puck along the boards',
      'Picks up the puck on the boards and skates away with it',
      'Ahead of U7: shields the puck along the boards with stick and body position, then skates out',
    ],
    // Playing the game
    tp_x48m29: [
      'Watches or wanders in games; not sure where the puck or the net is',
      'Chases the puck with everyone; knows which net to shoot at',
      'Goes for the puck, tries to score, stops on the whistle',
      'Sometimes moves to open ice or helps a teammate; chases back when the other team has it',
      'Ahead of U7: reads where the puck is going and passes to an open teammate',
    ],
    // Effort and fun
    tp_rfrccj: [
      'Often does not want to join in; needs a coach or parent close by',
      'Joins in with encouragement; stops when it gets hard or after a fall',
      'Joins most drills, gets back up and keeps going, smiles at some point',
      'Keen for every drill, tries hard things again, cheers teammates on',
      'Ahead of U7: keeps going when tired, first in line, helps others join in',
    ],
  },
};

const SETS: GroupLevelSet[] = [U7_GROUPS];

export function groupLevelsFor(ageGroup: string): GroupLevelSet | null {
  return SETS.find((s) => s.ageGroup === ageGroup) ?? null;
}
