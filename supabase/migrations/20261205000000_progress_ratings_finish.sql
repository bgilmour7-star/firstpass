-- Finishing needs a full set of ratings (decision 0063, PR B). Safe to run twice.
-- Before this, a direct call with one rating and finish = true marked a coach finished, which unlocks teammates' scores.
-- 15 is the U7 set (the 15 skill groups). When another age group gets its own set, make this per age group.
create or replace function public.save_progress_ratings(r uuid, ratings jsonb, secs integer, finish boolean)
returns void language plpgsql security definer set search_path = ''
as $$
declare rnd public.progress_rounds; k text; v jsonb;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  select * into rnd from public.progress_rounds where id = r;
  if rnd.id is null then raise exception 'no-round'; end if;
  if not exists (select 1 from public.team_members where team_id = rnd.team_id and user_id = auth.uid() and progress_scoring) then
    raise exception 'not-scoring';
  end if;
  if rnd.closed_at is not null then raise exception 'round-closed'; end if;
  if jsonb_typeof(ratings) <> 'object' then raise exception 'bad-ratings'; end if;
  if (select count(*) from jsonb_object_keys(ratings)) > 40 then raise exception 'bad-ratings'; end if;
  for k, v in select * from jsonb_each(ratings) loop
    if k !~ '^tp_[a-z0-9]{6}$' then raise exception 'bad-ratings'; end if;
    if jsonb_typeof(v) <> 'number' or (v::text)::numeric not between 1 and 5 or (v::text)::numeric <> trunc((v::text)::numeric) then
      raise exception 'bad-ratings';
    end if;
  end loop;
  if finish and (select count(*) from jsonb_object_keys(ratings)) < 15 then raise exception 'bad-ratings'; end if;
  insert into public.progress_scores as s (round_id, team_id, user_id, ratings, done, seconds, finished_at)
  values (r, rnd.team_id, auth.uid(), ratings, array(select jsonb_object_keys(ratings)), secs, case when finish then now() end)
  on conflict (round_id, user_id) do update set
    ratings = excluded.ratings,
    done = excluded.done,
    seconds = excluded.seconds,
    finished_at = coalesce(s.finished_at, excluded.finished_at);
end;
$$;
revoke all on function public.save_progress_ratings(uuid, jsonb, integer, boolean) from public, anon;
grant execute on function public.save_progress_ratings(uuid, jsonb, integer, boolean) to authenticated;
