-- A season goal may be at or below the team's score (decision 0071): "keep it there".
-- Safe to run twice (create or replace). Same function as 20261207000000_goals_target_score.sql without the
-- "target must be above the baseline" check; the target still has to be 1.0 to 5.0 in 0.5 steps.
-- Run after the merge. Until it has run, saving a goal at or below the score says it couldn't be saved; nothing else changes.

create or replace function public.set_progress_goal_score(team uuid, attr text, target_score numeric, by_date date, baseline_round uuid, baseline numeric)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare new_id uuid;
begin
  if not public.is_head_coach(team) then raise exception 'not-head-coach'; end if;
  if attr not in ('Skating', 'Puck control', 'Passing', 'Shooting', 'Checking', 'Game sense', 'Effort & fun') then raise exception 'bad-attribute'; end if;
  if target_score is null or target_score < 1 or target_score > 5 or (target_score * 2) <> round(target_score * 2) then raise exception 'bad-target'; end if;
  if baseline is null or baseline < 1 or baseline > 5 then raise exception 'bad-target'; end if;
  if by_date is null or by_date <= (now() at time zone 'America/Vancouver')::date then raise exception 'bad-date'; end if;
  if not exists (
    select 1 from public.progress_rounds r join public.progress_scores s on s.round_id = r.id
    where r.id = baseline_round and r.team_id = team and s.user_id = auth.uid() and s.finished_at is not null
  ) then raise exception 'no-report'; end if;
  update public.progress_goals g set ended_at = now() where g.team_id = team and g.attribute = attr and g.ended_at is null;
  insert into public.progress_goals (team_id, attribute, target_score, by_date, baseline_round_id, baseline_score, set_by)
  values (team, attr, target_score, by_date, baseline_round, round(baseline, 1), auth.uid())
  returning id into new_id;
  return new_id;
end;
$$;
revoke all on function public.set_progress_goal_score(uuid, text, numeric, date, uuid, numeric) from public, anon;
grant execute on function public.set_progress_goal_score(uuid, text, numeric, date, uuid, numeric) to authenticated;
