-- Checking: a seventh scored area (decision 0062). Stick checks and winning the puck back get their own monthly
-- score, goal and ice-time share. Past rounds and goals stay as they are: they simply have no Checking answer.
-- Safe to run twice. Same two functions as 20261116000000 and 20261120000000 with the new area in the allowed list.

alter table public.progress_goals drop constraint if exists progress_goals_attribute_check;
alter table public.progress_goals add constraint progress_goals_attribute_check
  check (attribute in ('Skating', 'Puck control', 'Passing', 'Shooting', 'Checking', 'Game sense', 'Effort & fun'));

create or replace function public.save_progress_score(r uuid, answers jsonb, done text[], no_change text[], secs integer, finish boolean)
returns void language plpgsql security definer set search_path = ''
as $$
declare rnd public.progress_rounds; k text; v jsonb; tot int;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  select * into rnd from public.progress_rounds where id = r;
  if rnd.id is null then raise exception 'no-round'; end if;
  if not exists (select 1 from public.team_members where team_id = rnd.team_id and user_id = auth.uid() and progress_scoring) then
    raise exception 'not-scoring';
  end if;
  if rnd.closed_at is not null then raise exception 'round-closed'; end if;
  if jsonb_typeof(answers) <> 'object' then raise exception 'bad-answers'; end if;
  for k, v in select * from jsonb_each(answers) loop
    if k not in ('Skating', 'Puck control', 'Passing', 'Shooting', 'Checking', 'Game sense', 'Effort & fun') then raise exception 'bad-attribute'; end if;
    if jsonb_typeof(v) <> 'array' or jsonb_array_length(v) <> 5 then raise exception 'bad-counts'; end if;
    -- Five whole numbers, none negative: no nulls, strings or fractions.
    if exists (select 1 from jsonb_array_elements(v) as e(x) where jsonb_typeof(e.x) <> 'number' or (e.x::text)::numeric < 0 or (e.x::text)::numeric <> trunc((e.x::text)::numeric)) then
      raise exception 'bad-counts';
    end if;
    select coalesce(sum((e.x::text)::int), 0) into tot from jsonb_array_elements(v) as e(x);
    if tot > rnd.skaters or tot = 0 then raise exception 'bad-counts'; end if;
  end loop;
  -- done and no_change only ever name the seven skills (no free text, so no kids' names).
  if exists (select 1 from unnest(coalesce(done, '{}') || coalesce(no_change, '{}')) as u(a) where u.a not in ('Skating', 'Puck control', 'Passing', 'Shooting', 'Checking', 'Game sense', 'Effort & fun')) then
    raise exception 'bad-attribute';
  end if;
  insert into public.progress_scores as s (round_id, team_id, user_id, answers, done, no_change, seconds, finished_at)
  values (r, rnd.team_id, auth.uid(), answers, done, no_change, secs, case when finish then now() end)
  on conflict (round_id, user_id) do update set
    answers = excluded.answers,
    done = excluded.done,
    no_change = excluded.no_change,
    seconds = excluded.seconds,
    finished_at = coalesce(s.finished_at, excluded.finished_at);
end;
$$;
revoke all on function public.save_progress_score(uuid, jsonb, text[], text[], integer, boolean) from public, anon;
grant execute on function public.save_progress_score(uuid, jsonb, text[], text[], integer, boolean) to authenticated;

create or replace function public.set_progress_goal(team uuid, attr text, target smallint[], by_date date)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare base public.progress_rounds; tot int; new_id uuid; start numeric;
begin
  if not public.is_head_coach(team) then raise exception 'not-head-coach'; end if;
  if attr not in ('Skating', 'Puck control', 'Passing', 'Shooting', 'Checking', 'Game sense', 'Effort & fun') then raise exception 'bad-attribute'; end if;
  if target is null or array_length(target, 1) <> 5 or exists (select 1 from unnest(target) t(n) where t.n is null or t.n < 0) then raise exception 'bad-target'; end if;
  if by_date is null or by_date <= (now() at time zone 'America/Vancouver')::date then raise exception 'bad-date'; end if;
  -- The baseline: the newest round the head coach has finished themselves, so the goal starts from the
  -- report they're looking at and never from a month whose answers they can't see yet (P2).
  select r.* into base from public.progress_rounds r
  where r.team_id = team and exists (select 1 from public.progress_scores s where s.round_id = r.id and s.user_id = auth.uid() and s.finished_at is not null)
  order by r.month desc limit 1;
  if base.id is null then raise exception 'no-report'; end if;
  -- Same maths as the report: every finished coach's skaters averaged together, one decimal.
  select round(sum(e.ord * e.n)::numeric / nullif(sum(e.n), 0), 1) into start
  from public.progress_scores s,
    lateral (select (x.v)::int as n, x.ord from jsonb_array_elements_text(s.answers -> attr) with ordinality as x(v, ord)) e
  where s.round_id = base.id and s.finished_at is not null and jsonb_typeof(s.answers -> attr) = 'array';
  if start is null then raise exception 'no-report'; end if;
  select sum(t.n) into tot from unnest(target) t(n);
  if tot = 0 or tot > base.skaters then raise exception 'bad-target'; end if;
  update public.progress_goals g set ended_at = now() where g.team_id = team and g.attribute = attr and g.ended_at is null;
  insert into public.progress_goals (team_id, attribute, target, by_date, baseline_round_id, baseline_score, set_by)
  values (team, attr, target, by_date, base.id, start, auth.uid())
  returning id into new_id;
  return new_id;
end;
$$;
revoke all on function public.set_progress_goal(uuid, text, smallint[], date) from public, anon;
grant execute on function public.set_progress_goal(uuid, text, smallint[], date) to authenticated;
