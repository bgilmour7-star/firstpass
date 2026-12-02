-- Where a team's season started (build plan 16.3, decision 0059): { theme, since }. Null means no season set.
-- Where the team is now is worked out from the practices it has run. Safe to run twice. RLS is unchanged
-- (same table: head coaches update their own team).
alter table public.teams add column if not exists season jsonb;
