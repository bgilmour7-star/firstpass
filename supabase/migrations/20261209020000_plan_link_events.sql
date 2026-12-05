-- Shared plan links: count who opens one and who taps "Plan your first practice" from it.
-- Two new cookieless events (same daily visitor hash as the landing page, no token and no user id): `plan_view`
-- and `plan_start`. They are not landing-page visits, so the lead funnel doesn't count them. An account made
-- the same day from a visitor who opened a plan link is credited to it in account_sources (source 'plan-link').
-- Safe to run twice.

alter table public.page_events drop constraint if exists page_events_name_check;
alter table public.page_events add constraint page_events_name_check
  check (name in ('view', 'reached_form', 'form_start', 'signup', 'sign_in', 'account_created', 'plan_view', 'plan_start'));

create or replace function public.record_site_event(event text, page text, ip text, agent text, came_from text, kind_of_device text, place text, signed_in boolean)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  today date := (now() at time zone 'America/Vancouver')::date;
  s bytea;
begin
  if event not in ('view', 'reached_form', 'form_start', 'signup', 'sign_in', 'account_created', 'plan_view', 'plan_start') then raise exception 'bad-event'; end if;
  insert into private.visit_salts (day, salt) values (today, extensions.gen_random_bytes(16)) on conflict (day) do nothing;
  delete from private.visit_salts where day < today;
  select salt into s from private.visit_salts where day = today;
  insert into public.page_events (name, path, visitor, source, device, region, signed_in)
  values (
    event,
    left(coalesce(page, '/'), 200),
    encode(extensions.digest(s || convert_to(coalesce(ip, '') || '|' || coalesce(agent, ''), 'UTF8'), 'sha256'), 'hex'),
    nullif(left(coalesce(came_from, ''), 60), ''),
    case when kind_of_device in ('phone', 'tablet', 'desktop') then kind_of_device end,
    nullif(left(coalesce(place, ''), 80), ''),
    coalesce(signed_in, false)
  );
end;
$$;

revoke all on function public.record_site_event(text, text, text, text, text, text, text, boolean) from public;
grant execute on function public.record_site_event(text, text, text, text, text, text, text, boolean) to anon, authenticated;

-- The account's source is the day's first visit; a plan link opened first counts as that visit.
create or replace function public.record_account_source(ip text, agent text, invited boolean)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  today date := (now() at time zone 'America/Vancouver')::date;
  s bytea;
  who text;
  src text;
  page text;
  seen boolean := false;
begin
  if uid is null then return; end if;
  select salt into s from private.visit_salts where day = today;
  if s is not null then
    who := encode(extensions.digest(s || convert_to(coalesce(ip, '') || '|' || coalesce(agent, ''), 'UTF8'), 'sha256'), 'hex');
    select e.source, e.path, true into src, page, seen
    from public.page_events e
    where e.visitor = who and e.name in ('view', 'plan_view') and not e.automated
      and e.occurred_at >= (today::timestamp at time zone 'America/Vancouver')
    order by e.occurred_at
    limit 1;
  end if;
  insert into public.account_sources (user_id, invited, traced, source, landing)
  values (uid, coalesce(invited, false), coalesce(seen, false), src, page)
  on conflict (user_id) do nothing;
end;
$$;

revoke all on function public.record_account_source(text, text, boolean) from public;
revoke execute on function public.record_account_source(text, text, boolean) from anon;
grant execute on function public.record_account_source(text, text, boolean) to authenticated;
