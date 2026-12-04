-- Monthly skill group ratings, part C: the progress emails and Admin → Analytics read ratings (decision 0063).
-- Safe to run twice. Needs 20261204000000_progress_ratings.sql (the `ratings` column).
-- Run it after the merge: until it has run, emails and analytics show ratings rounds as unscored
-- (the app tolerates the missing field), and nothing else breaks.

-- 1. progress_email_scores gains `ratings`. Postgres won't change a function's columns in place, so drop first.
drop function if exists public.progress_email_scores(text, uuid);
create or replace function public.progress_email_scores(secret text, r uuid)
returns table (round_id uuid, month date, skaters smallint, user_id uuid, first_name text, scores boolean, emails boolean, finished boolean, answers jsonb, ratings jsonb)
language plpgsql security definer set search_path = ''
as $$
declare rnd public.progress_rounds; prev public.progress_rounds;
begin
  if secret is null or secret is distinct from (select s.value from private.settings s where s.key = 'cron_secret') then
    raise exception 'not allowed';
  end if;
  select * into rnd from public.progress_rounds pr where pr.id = r;
  select * into prev from public.progress_rounds pr where pr.team_id = rnd.team_id and pr.month < rnd.month order by pr.month desc limit 1;
  return query
  select x.id, x.month, x.skaters, m.user_id,
    coalesce(nullif(u.raw_user_meta_data ->> 'first_name', ''), initcap(split_part(u.email, '@', 1))),
    m.progress_scoring,
    m.progress_emails,
    s.finished_at is not null,
    case when s.finished_at is not null then s.answers end,
    case when s.finished_at is not null then s.ratings end
  from public.progress_rounds x
  join public.team_members m on m.team_id = x.team_id
  join auth.users u on u.id = m.user_id
  left join public.progress_scores s on s.round_id = x.id and s.user_id = m.user_id
  where x.id = rnd.id or x.id = prev.id;
end;
$$;
revoke all on function public.progress_email_scores(text, uuid) from public;
-- The cron route calls it with the anon key; the secret check inside is the gate.
grant execute on function public.progress_email_scores(text, uuid) to anon, authenticated;

-- 2. The rows behind Analytics → Progress scoring, now with each finished coach's ratings.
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
      select jsonb_agg(jsonb_build_object('teamId', g.team_id, 'attribute', g.attribute, 'target', g.target, 'byDate', g.by_date,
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
