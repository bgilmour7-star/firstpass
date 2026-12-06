-- The after-practice email says "scrimmage" for a scrimmage (the check-in is a different survey).
-- claim_checkin_emails gains practice_type; the body is otherwise the one from 20261021000000_checkin_emails.sql.
-- A returned table can't change shape in place, so drop and recreate. Safe to run twice.

drop function if exists public.claim_checkin_emails(text);
create function public.claim_checkin_emails(secret text)
returns table (practice_id uuid, user_id uuid, email text, team_name text, practice_date date, start_time time, next_date date, checked_in text[], practice_type text)
language plpgsql security definer set search_path = ''
as $$
begin
  if secret is null or secret is distinct from (select s.value from private.settings s where s.key = 'cron_secret') then
    raise exception 'not allowed';
  end if;
  return query
  with due as (
    select p.id as practice_id, m.user_id, u.email::text as email, t.name as team_name, p.team_id, p.date as practice_date, p.start_time, p.type as practice_type
    from public.practices p
    join public.teams t on t.id = p.team_id
    join public.team_members m on m.team_id = p.team_id
    join auth.users u on u.id = m.user_id
    where m.checkin_emails
      and u.email is not null
      and jsonb_array_length(p.blocks) > 0
      and ((p.date + p.start_time + make_interval(mins => p.minutes + 30)) at time zone 'America/Vancouver') <= now()
      and ((p.date + p.start_time + make_interval(mins => p.minutes)) at time zone 'America/Vancouver') > now() - interval '6 hours'
      and not exists (select 1 from public.practice_checkins c where c.practice_id = p.id and c.user_id = m.user_id)
      and not exists (select 1 from public.checkin_emails e where e.practice_id = p.id and e.user_id = m.user_id)
    limit 50
  ), claimed as (
    insert into public.checkin_emails (practice_id, user_id)
    select d.practice_id, d.user_id from due d
    on conflict do nothing
    returning checkin_emails.practice_id, checkin_emails.user_id
  )
  select d.practice_id, d.user_id, d.email, d.team_name, d.practice_date, d.start_time,
    (select min(n.date) from (
       select p2.date from public.practices p2 where p2.team_id = d.team_id and p2.date > d.practice_date
       union all
       select i.date from public.ice_times i where i.team_id = d.team_id and i.kind = 'practice' and not i.cancelled and not i.ignored and i.date > d.practice_date
     ) n) as next_date,
    coalesce((select array_agg(c.editor order by c.saved_at) from public.practice_checkins c where c.practice_id = d.practice_id), '{}') as checked_in,
    d.practice_type
  from due d
  join claimed c on c.practice_id = d.practice_id and c.user_id = d.user_id;
end;
$$;

revoke all on function public.claim_checkin_emails(text) from public;
grant execute on function public.claim_checkin_emails(text) to anon, authenticated;
