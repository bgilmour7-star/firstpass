-- Monthly skill group ratings (decision 0063). Safe to run twice. Run the whole file in the Supabase SQL editor.
--
-- Once a month every coach gives each skill group one rating, 1 to 5 (15 groups for U7). No counts of skaters.
-- Ratings sit beside the old answers on progress_scores, so past rounds keep the counts they were scored with.

-- 1. Ratings by skill group (topic id from content/skills/library.json), e.g. {"tp_smb857": 3}.
alter table public.progress_scores add column if not exists ratings jsonb not null default '{}';

-- 2. Save a coach's ratings (as they go, and when they finish). done holds the topic ids rated so far.
-- The app checks the ids against the library; here we check the shape and the 1..5 range.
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

-- 3. Open rounds: as before, but a team no longer needs skaters (nobody is counted), and new rounds use the
-- skill group level set.
create or replace function public.open_progress_rounds()
returns integer language plpgsql security definer set search_path = ''
as $$
declare t record; opened int := 0; m date := date_trunc('month', (now() at time zone 'America/Vancouver'))::date;
begin
  for t in
    select tm.id
    from public.teams tm
    where tm.age_group = 'U7'
      and not exists (select 1 from public.progress_rounds pr where pr.team_id = tm.id and pr.month = m)
      and exists (
        select 1 from public.practices p
        where p.team_id = tm.id
          and p.date >= m
          and jsonb_array_length(p.blocks) > 0
          and ((p.date + p.start_time + make_interval(mins => p.minutes)) at time zone 'America/Vancouver') <= now()
      )
  loop
    update public.progress_rounds set closed_at = now() where team_id = t.id and closed_at is null;
    insert into public.progress_rounds (team_id, month, levels_version, skaters)
    values (t.id, m, 'U7-groups-2026-12-03', 0)
    on conflict (team_id, month) do nothing;
    opened := opened + 1;
  end loop;
  return opened;
end;
$$;
revoke all on function public.open_progress_rounds() from public, anon, authenticated;
