import 'server-only';
import { cache } from 'react';
import { getAppStore } from '@/lib/app/store';
import { clock, addMinutes, practiceFocus, todayUnits } from '@/lib/plans/schema';

// The shared plan, read once per request for the page, its preview text and its preview image.
export const loadShared = cache(async (token: string) => (/^[A-Za-z0-9_-]{32,64}$/.test(token) ? (await getAppStore()).sharedPractice(token) : null));

/** What a chat shows when the link is pasted: team, day and time, and what the practice is. Team-level only. */
export async function describeShared(token: string) {
  const shared = await loadShared(token);
  if (!shared) return null;
  const { team, groups, practice, drills } = shared;
  const byId = new Map(drills.map((d) => [d.id, d]));
  const units = todayUnits({ groups: groups ?? [{ group: 'Sharks', skaters: 1 }, { group: 'Bears', skaters: 1 }, { group: 'Eagles', skaters: 1 }] }, practice.attendance);
  const focus = practiceFocus(practice.blocks, byId, units.length).filter((f) => f.level === 2).map((f) => f.attribute.toLowerCase());
  const day = new Date(practice.date + 'T12:00:00').toLocaleDateString('en-CA', { weekday: 'long', month: 'long', day: 'numeric' });
  const time = `${clock(practice.startTime)}–${clock(addMinutes(practice.startTime, practice.minutes))}`;
  const drillCount = practice.blocks.filter((b) => b.kind !== 'activity').length;
  const what = `${practice.minutes} min · ${drillCount} drill${drillCount === 1 ? '' : 's'}${focus.length ? ` · ${focus.slice(0, 2).join(' and ')}` : ''}`;
  return { team, day, time, what, focus };
}
