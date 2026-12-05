-- Admin → Conversions (Milestone 15, decision 0066): one row per account and per team, for Brett only.
-- Additive and safe to run twice. Nothing here stores a new fact except research_people.internal.
--
-- Accounts are named by their research code (c-0104), never an email or user id. Where an account came from
-- (decision 0052) is shown next to that code for Brett only: decision 0066 records the change.

-- Brett's own accounts (and anyone else he marks) so they can be left out of the numbers.
alter table public.research_people add column if not exists internal boolean not null default false;

-- When a practice's ice time ended, in the time zone it was planned in.
create or replace function public.practice_ended_at(d date, t time, mins int)
returns timestamptz language sql immutable set search_path = ''
as $$ select ((d + t + make_interval(mins => mins)) at time zone 'America/Vancouver'); $$;

-- Every confirmed, non-deleted account: its day, where it came from, and how far it got.
-- Days are Vancouver days (noon, like account_sources_report), not timestamps.
create or replace function public.conversion_accounts()
returns table (code text, created_on date, internal boolean, invited boolean, traced boolean, source text, landing text,
               teams_made int, teams_joined int, first_team_on date, planned boolean, ran_practice boolean, first_practice_on date)
language sql stable security definer set search_path = ''
as $$
  select r.code,
         (u.created_at at time zone 'America/Vancouver')::date,
         coalesce(r.internal, false),
         coalesce(a.invited, false),
         coalesce(a.traced, false),
         a.source,
         a.landing,
         (select count(*)::int from public.team_members m where m.user_id = u.id and m.role = 'head_coach'),
         (select count(*)::int from public.team_members m where m.user_id = u.id and m.role <> 'head_coach'),
         (select (min(m.created_at) at time zone 'America/Vancouver')::date from public.team_members m where m.user_id = u.id),
         exists (select 1 from public.team_members m join public.practices p on p.team_id = m.team_id
                 where m.user_id = u.id and jsonb_array_length(p.blocks) > 0),
         exists (select 1 from public.team_members m join public.practices p on p.team_id = m.team_id
                 where m.user_id = u.id and jsonb_array_length(p.blocks) > 0
                   and public.practice_ended_at(p.date, p.start_time, p.minutes) <= now()),
         (select (min(public.practice_ended_at(p.date, p.start_time, p.minutes)) at time zone 'America/Vancouver')::date
            from public.team_members m join public.practices p on p.team_id = m.team_id
            where m.user_id = u.id and jsonb_array_length(p.blocks) > 0
              and public.practice_ended_at(p.date, p.start_time, p.minutes) <= now())
  from auth.users u
  left join public.research_people r on r.user_id = u.id
  left join public.account_sources a on a.user_id = u.id
  where public.can_see_analytics()
    and u.email_confirmed_at is not null and u.deleted_at is null
  order by u.created_at desc;
$$;

-- Every team: when it was made, by whom (their code), and whether it planned and ran a practice. No names.
create or replace function public.conversion_teams()
returns table (created_on date, age_group text, ice text, head_code text, internal boolean, coaches int,
               planned boolean, ran_practice boolean, first_practice_on date, practices_run int)
language sql stable security definer set search_path = ''
as $$
  select (t.created_at at time zone 'America/Vancouver')::date,
         t.age_group,
         t.ice,
         (select r.code from public.team_members m join public.research_people r on r.user_id = m.user_id
           where m.team_id = t.id and m.role = 'head_coach' order by m.created_at limit 1),
         coalesce((select bool_or(r.internal) from public.team_members m join public.research_people r on r.user_id = m.user_id
                    where m.team_id = t.id and m.role = 'head_coach'), false),
         (select count(*)::int from public.team_members m where m.team_id = t.id),
         exists (select 1 from public.practices p where p.team_id = t.id and jsonb_array_length(p.blocks) > 0),
         exists (select 1 from public.practices p where p.team_id = t.id and jsonb_array_length(p.blocks) > 0
                   and public.practice_ended_at(p.date, p.start_time, p.minutes) <= now()),
         (select (min(public.practice_ended_at(p.date, p.start_time, p.minutes)) at time zone 'America/Vancouver')::date
            from public.practices p where p.team_id = t.id and jsonb_array_length(p.blocks) > 0
              and public.practice_ended_at(p.date, p.start_time, p.minutes) <= now()),
         (select count(*)::int from public.practices p where p.team_id = t.id and jsonb_array_length(p.blocks) > 0
                   and public.practice_ended_at(p.date, p.start_time, p.minutes) <= now())
  from public.teams t
  where public.can_see_analytics()
  order by t.created_at desc;
$$;

revoke all on function public.practice_ended_at(date, time, int) from public, anon;
revoke all on function public.conversion_accounts() from public, anon;
revoke all on function public.conversion_teams() from public, anon;
grant execute on function public.practice_ended_at(date, time, int) to authenticated, service_role;
grant execute on function public.conversion_accounts() to authenticated, service_role;
grant execute on function public.conversion_teams() to authenticated, service_role;

-- Mark Brett's own account as internal (run once; the email stays out of the repo):
--   update public.research_people set internal = true where email = 'bgilmour7@gmail.com';
