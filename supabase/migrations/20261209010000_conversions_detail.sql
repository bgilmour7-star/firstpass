-- Admin → Conversions, the detail the approved mock shows (decision 0066): first names, sign-in method, practices run,
-- last active, survey and notes flags, the first team's name and role, and for teams the name, skaters and creator.
-- Replaces conversion_accounts() and conversion_teams() from 20261209000000 (their return shapes grow, so they are dropped
-- and made again). Additive and safe to run twice. Brett only (can_see_analytics()). No email addresses and no user ids leave
-- these functions; a person is named by research code and first name.

drop function if exists public.conversion_accounts();
drop function if exists public.conversion_teams();

create function public.conversion_accounts()
returns table (code text, created_on date, internal boolean, invited boolean, traced boolean, source text, landing text,
               teams_made int, teams_joined int, first_team_on date, planned boolean, ran_practice boolean, first_practice_on date,
               first_name text, method text, practices_run int, last_active_on date, survey_answered boolean, notes int,
               unsubscribed boolean, team_name text, team_role text, team_joined_on date, team_age text)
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
              and public.practice_ended_at(p.date, p.start_time, p.minutes) <= now()),
         coalesce(r.first_name, nullif(left(trim(u.raw_user_meta_data ->> 'first_name'), 60), '')),
         case when u.raw_app_meta_data ->> 'provider' = 'google' then 'google' else 'email' end,
         -- Same rule as discovery_usage(): practices with blocks that ended after the person joined the team.
         (select count(*)::int from public.team_members m join public.practices p on p.team_id = m.team_id
           where m.user_id = u.id and jsonb_array_length(p.blocks) > 0
             and ((p.date + p.start_time) at time zone 'America/Vancouver') >= m.created_at
             and public.practice_ended_at(p.date, p.start_time, p.minutes) <= now()),
         (greatest(
            (select max(e.at) from public.practice_edits e where e.user_id = u.id),
            (select max(c.saved_at) from public.practice_checkins c where c.user_id = u.id),
            (select max(v.viewed_at) from public.practice_views v where v.user_id = u.id)
          ) at time zone 'America/Vancouver')::date,
         exists (select 1 from public.survey_responses s where s.person_id = r.id),
         (select count(*)::int from public.coach_notes n where n.person_id = r.id),
         coalesce(r.unsubscribed_at is not null, false),
         (select t.name from public.team_members m join public.teams t on t.id = m.team_id where m.user_id = u.id order by m.created_at limit 1),
         (select m.role from public.team_members m where m.user_id = u.id order by m.created_at limit 1),
         (select (m.created_at at time zone 'America/Vancouver')::date from public.team_members m where m.user_id = u.id order by m.created_at limit 1),
         (select t.age_group from public.team_members m join public.teams t on t.id = m.team_id where m.user_id = u.id order by m.created_at limit 1)
  from auth.users u
  left join public.research_people r on r.user_id = u.id
  left join public.account_sources a on a.user_id = u.id
  where public.can_see_analytics()
    and u.email_confirmed_at is not null and u.deleted_at is null
  order by u.created_at desc;
$$;

create function public.conversion_teams()
returns table (created_on date, age_group text, ice text, head_code text, internal boolean, coaches int,
               planned boolean, ran_practice boolean, first_practice_on date, practices_run int,
               name text, skaters int, creator_name text, last_practice_on date, source text, traced boolean, invited boolean)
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
                   and public.practice_ended_at(p.date, p.start_time, p.minutes) <= now()),
         t.name,
         (select coalesce(sum((g ->> 'skaters')::int), 0)::int from jsonb_array_elements(t.groups) g),
         (select coalesce(r.first_name, nullif(left(trim(u.raw_user_meta_data ->> 'first_name'), 60), ''))
            from public.team_members m join auth.users u on u.id = m.user_id
            left join public.research_people r on r.user_id = m.user_id
           where m.team_id = t.id and m.role = 'head_coach' order by m.created_at limit 1),
         (select (max(public.practice_ended_at(p.date, p.start_time, p.minutes)) at time zone 'America/Vancouver')::date
            from public.practices p where p.team_id = t.id and jsonb_array_length(p.blocks) > 0
              and public.practice_ended_at(p.date, p.start_time, p.minutes) <= now()),
         -- Where the creator came from (the same channel fields as their account).
         (select a.source from public.team_members m join public.account_sources a on a.user_id = m.user_id where m.team_id = t.id and m.role = 'head_coach' order by m.created_at limit 1),
         coalesce((select a.traced from public.team_members m join public.account_sources a on a.user_id = m.user_id where m.team_id = t.id and m.role = 'head_coach' order by m.created_at limit 1), false),
         coalesce((select a.invited from public.team_members m join public.account_sources a on a.user_id = m.user_id where m.team_id = t.id and m.role = 'head_coach' order by m.created_at limit 1), false)
  from public.teams t
  where public.can_see_analytics()
  order by t.created_at desc;
$$;

revoke all on function public.conversion_accounts() from public, anon;
revoke all on function public.conversion_teams() from public, anon;
grant execute on function public.conversion_accounts() to authenticated, service_role;
grant execute on function public.conversion_teams() to authenticated, service_role;
