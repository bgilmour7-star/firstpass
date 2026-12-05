-- Season dates (build plan 2.2): a team's season start and end. Only what the head coach typed is stored.
-- Null means "follow the calendar feed": the first and last practice in it. Safe to run twice.
-- RLS is unchanged: the head coach updates their own team through the existing "head coach edits the team" policy.

alter table public.teams add column if not exists season_start date;
alter table public.teams add column if not exists season_end date;

alter table public.teams drop constraint if exists teams_season_order;
alter table public.teams add constraint teams_season_order
  check (season_start is null or season_end is null or season_end >= season_start);
