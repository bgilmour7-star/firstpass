-- Scrimmage check-in (build plan 16.x): the skill group, and optionally one skill, a coach wants to work on next.
-- Library ids only (tp_ and sk_), never a child. Safe to run twice.

alter table public.practice_checkins add column if not exists focus jsonb;

alter table public.practice_checkins drop constraint if exists practice_checkins_focus_shape;
alter table public.practice_checkins add constraint practice_checkins_focus_shape
  check (focus is null or (jsonb_typeof(focus) = 'object' and (focus ->> 'topic') ~ '^tp_[a-z0-9]{6}$' and ((focus ->> 'skill') is null or (focus ->> 'skill') ~ '^sk_[a-z0-9]{6}$')));
