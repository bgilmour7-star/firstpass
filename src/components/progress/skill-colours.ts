import type { Attribute } from '@/lib/progress/levels';

// Skill colours (decision 0076, option "full wheel"). Used only where a skill must be told apart from the others in one
// block (the stacked bar on the practices page), never for status. The skill is always named or numbered beside its colour,
// and the skills always keep the same order. Full class names so Tailwind finds them.
export const SKILL_FILL: Record<Attribute, string> = {
  Skating: 'bg-skill-skating text-on-skill',
  'Puck control': 'bg-skill-puck text-on-skill',
  Passing: 'bg-skill-passing text-on-skill',
  Shooting: 'bg-skill-shooting text-on-skill',
  Checking: 'bg-skill-checking text-on-skill',
  'Game sense': 'bg-skill-game text-on-skill',
  'Effort & fun': 'bg-skill-effort text-on-skill',
};
export const SKILL_DOT: Record<Attribute, string> = {
  Skating: 'bg-skill-skating',
  'Puck control': 'bg-skill-puck',
  Passing: 'bg-skill-passing',
  Shooting: 'bg-skill-shooting',
  Checking: 'bg-skill-checking',
  'Game sense': 'bg-skill-game',
  'Effort & fun': 'bg-skill-effort',
};
