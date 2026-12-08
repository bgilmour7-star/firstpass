-- Brett reads team names on feedback (decision 0067). Safe to run twice.
-- The only select policy on teams is "members read their team", so the embedded teams(name) on
-- Admin → Feedback came back empty for Brett. This lets can_see_analytics() read teams (names and
-- age groups and the team's other columns, such as join_code and calendar_url: Brett is the owner, there is no
-- player data in this table, and the app selects only the name).
drop policy if exists "analytics reads teams" on public.teams;
create policy "analytics reads teams" on public.teams
  for select using (public.can_see_analytics());
