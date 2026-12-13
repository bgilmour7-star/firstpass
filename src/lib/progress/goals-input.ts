import { z } from 'zod';
import { ATTRIBUTES } from './levels';

/** What the goals sheet sends (decisions 0065, 0071): the goals to set, the one end date, and the skills whose goal to take off. */
export const goalsInput = z.object({
  goals: z
    .array(z.object({ attribute: z.enum(ATTRIBUTES), targetScore: z.number().min(1).max(5).refine((n) => n * 2 === Math.round(n * 2)) }))
    .max(ATTRIBUTES.length)
    .refine((xs) => new Set(xs.map((x) => x.attribute)).size === xs.length),
  byDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  /** Areas whose goal to take off. */
  remove: z.array(z.enum(ATTRIBUTES)).max(ATTRIBUTES.length),
});
