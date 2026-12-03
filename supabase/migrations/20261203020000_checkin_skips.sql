-- A coach who skips a check-in means it: no more nudges for that practice (Home, the next plan, Today).
-- The practice's own card and its history still offer it. One row per coach per practice, private to
-- that coach; no answers are stored, so it isn't a check-in and no check-in count includes it.
create table if not exists public.checkin_skips (
  practice_id uuid not null references public.practices (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  skipped_at timestamptz not null default now(),
  -- Where Skip was pressed, for analytics only: the card on Home, or the prompt at the top of the next plan.
  source text not null default 'plan' check (source in ('home', 'plan')),
  primary key (practice_id, user_id)
);

alter table public.checkin_skips enable row level security;

drop policy if exists "coaches manage their own check-in skips" on public.checkin_skips;
create policy "coaches manage their own check-in skips" on public.checkin_skips for all using (user_id = auth.uid()) with check (user_id = auth.uid());
