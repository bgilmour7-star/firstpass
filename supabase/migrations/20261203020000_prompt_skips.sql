-- A coach who skips a prompt means it: nothing asks about that same thing again. This is for the "Next up"
-- prompts (check in on a practice, score a round, make a plan for ice) and the prompt at the top of the
-- next plan. What was skipped stays reachable where it lives (the practice's own card and page, Progress,
-- the Plans list). One row per coach per thing, private to that coach; no answers are stored, so a skipped
-- check-in isn't a check-in and no check-in count includes it.
-- ref is the id of the thing asked about (a practice, a progress round or an ice time), kept as text so
-- one table serves every kind.
create table if not exists public.prompt_skips (
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('checkin', 'score', 'plan')),
  ref text not null,
  skipped_at timestamptz not null default now(),
  -- Where Skip was pressed, for analytics only: the card on Home, or the prompt at the top of the next plan.
  source text not null default 'home' check (source in ('home', 'plan')),
  primary key (user_id, kind, ref)
);

alter table public.prompt_skips enable row level security;

drop policy if exists "coaches manage their own skipped prompts" on public.prompt_skips;
create policy "coaches manage their own skipped prompts" on public.prompt_skips for all using (user_id = auth.uid()) with check (user_id = auth.uid());
