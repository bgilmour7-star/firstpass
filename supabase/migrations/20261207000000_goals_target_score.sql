-- Season goals as a target score per area (decision 0065, milestone 14 PR D).
-- Safe to run twice. Needs 20261118000000_progress_goals.sql and 20261203040000_checking_area.sql.
-- Run after the merge. Until it has run, the goals page says goals need their database update; nothing else changes.
-- Old goals (a target spread) keep their rows and stay hidden: they have no target_score.

-- 1. A goal holds either the old spread or the new score target.
alter table public.progress_goals add column if not exists target_score numeric(2, 1);
alter table public.progress_goals alter column target drop not null;
alter table public.progress_goals drop constraint if exists progress_goals_target_score_check;
alter table public.progress_goals add constraint progress_goals_target_score_check
  check (target_score is null or (target_score between 1.0 and 5.0 and (target_score * 2) = round(target_score * 2)));
alter table public.progress_goals drop constraint if exists progress_goals_target_check;
alter table public.progress_goals add constraint progress_goals_target_check
  check (target is null or array_length(target, 1) = 5);

-- 2. Set (or change) the goal for one area: head coach only, a date ahead, a target in 0.5 steps above the baseline.
-- The baseline is a round the head coach has finished themselves and the team's score for the area in it. The app
-- works the score out from the ratings (the area-to-group map lives in content/skills/library.json, not here), so
-- the function checks the round and the range, not the value. It only ever changes this team's own chart.
create or replace function public.set_progress_goal_score(team uuid, attr text, target_score numeric, by_date date, baseline_round uuid, baseline numeric)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare new_id uuid;
begin
  if not public.is_head_coach(team) then raise exception 'not-head-coach'; end if;
  if attr not in ('Skating', 'Puck control', 'Passing', 'Shooting', 'Checking', 'Game sense', 'Effort & fun') then raise exception 'bad-attribute'; end if;
  if target_score is null or target_score < 1 or target_score > 5 or (target_score * 2) <> round(target_score * 2) then raise exception 'bad-target'; end if;
  if baseline is null or baseline < 1 or baseline > 5 or target_score <= round(baseline, 1) then raise exception 'bad-target'; end if;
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

-- 3. Analytics reads the score target too (progress_usage, as in 20261206000000, with 'targetScore' on each goal).
create or replace function public.progress_usage(m date)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare prev date := (m - interval '1 month')::date;
begin
  if not public.can_see_analytics() then raise exception 'not-allowed'; end if;
  return jsonb_build_object(
    'teams', coalesce((
      select jsonb_agg(jsonb_build_object('id', t.id, 'name', t.name,
        'lastPlanAt', (select max(greatest(p.updated_at, p.created_at)) from public.practices p where p.team_id = t.id)))
      from public.teams t where t.age_group = 'U7'), '[]'::jsonb),
    'members', coalesce((
      select jsonb_agg(jsonb_build_object('teamId', mm.team_id, 'userId', mm.user_id, 'role', mm.role, 'scores', mm.progress_scoring))
      from public.team_members mm join public.teams t on t.id = mm.team_id where t.age_group = 'U7'), '[]'::jsonb),
    'rounds', coalesce((
      select jsonb_agg(jsonb_build_object('id', r.id, 'teamId', r.team_id, 'month', r.month, 'skaters', r.skaters))
      from public.progress_rounds r where r.month in (m, prev)), '[]'::jsonb),
    'scores', coalesce((
      select jsonb_agg(jsonb_build_object('roundId', s.round_id, 'teamId', s.team_id, 'userId', s.user_id,
        'finished', s.finished_at is not null, 'seconds', s.seconds, 'done', coalesce(array_length(s.done, 1), 0),
        'noChange', coalesce(array_length(s.no_change, 1), 0), 'answers', case when s.finished_at is not null then s.answers end,
        'ratings', case when s.finished_at is not null then s.ratings end))
      from public.progress_scores s join public.progress_rounds r on r.id = s.round_id where r.month in (m, prev)), '[]'::jsonb),
    'goals', coalesce((
      select jsonb_agg(jsonb_build_object('teamId', g.team_id, 'attribute', g.attribute, 'target', g.target, 'targetScore', g.target_score, 'byDate', g.by_date,
        'baselineRoundId', g.baseline_round_id, 'baselineScore', g.baseline_score, 'setAt', g.set_at))
      from public.progress_goals g where g.ended_at is null), '[]'::jsonb),
    'emailed', coalesce((
      select jsonb_agg(jsonb_build_object('roundId', e.round_id, 'userId', e.user_id))
      from public.progress_emails e join public.progress_rounds r on r.id = e.round_id where r.month = m and e.kind = 'scoring'), '[]'::jsonb),
    'views', coalesce((
      select jsonb_agg(jsonb_build_object('roundId', v.round_id, 'userId', v.user_id))
      from public.progress_report_views v join public.progress_rounds r on r.id = v.round_id where r.month = m), '[]'::jsonb),
    'taken', coalesce((
      select jsonb_agg(jsonb_build_object('teamId', x.team_id, 'key', x.key))
      from public.progress_goal_suggestions x where (x.taken_at at time zone 'America/Vancouver')::date >= m and (x.taken_at at time zone 'America/Vancouver')::date < (m + interval '1 month')), '[]'::jsonb),
    'kept', coalesce((
      select jsonb_agg(jsonb_build_object('teamId', k.team_id, 'key', k.key))
      from public.practice_suggestions_kept k where k.key like 'goal:%' and (k.kept_at at time zone 'America/Vancouver')::date >= m and (k.kept_at at time zone 'America/Vancouver')::date < (m + interval '1 month')), '[]'::jsonb),
    'months', coalesce((select jsonb_agg(distinct r.month order by r.month desc) from public.progress_rounds r), '[]'::jsonb)
  );
end;
$$;
revoke all on function public.progress_usage(date) from public, anon;
grant execute on function public.progress_usage(date) to authenticated;
