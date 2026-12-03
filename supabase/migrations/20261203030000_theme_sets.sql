-- Themes and phases per age group, editable in Admin → Phases (decision 0061).
-- A set is a draft the admins edit and a published copy coaches' seasons run on. Publishing copies the
-- draft over the published row and clears the draft. Until U7 is first published, the app uses the set in
-- content/skills/themes.json. Ids inside a set are permanent (teams store their position by theme id).
create table if not exists public.theme_published (
  age_group text primary key check (age_group in ('U5', 'U7', 'U9', 'U11', 'U13')),
  doc jsonb not null,
  published_at timestamptz not null default now(),
  published_by uuid references auth.users (id) on delete set null
);

create table if not exists public.theme_drafts (
  age_group text primary key check (age_group in ('U5', 'U7', 'U9', 'U11', 'U13')),
  doc jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null
);

alter table public.theme_published enable row level security;
alter table public.theme_drafts enable row level security;

-- Any signed-in coach reads what is published; only admins write it. Drafts are admins only.
drop policy if exists "signed-in read published themes" on public.theme_published;
create policy "signed-in read published themes" on public.theme_published for select using (auth.uid() is not null);
drop policy if exists "admins write published themes" on public.theme_published;
create policy "admins write published themes" on public.theme_published for all using (public.is_admin()) with check (public.is_admin());
drop policy if exists "admins manage theme drafts" on public.theme_drafts;
create policy "admins manage theme drafts" on public.theme_drafts for all using (public.is_admin()) with check (public.is_admin());

-- How many teams of an age group are on each theme, so an admin can't publish away a theme a team is
-- standing on. Counts only: no team names. Teams are private to their coaches, so this is the one way an
-- admin sees across them, and only admins can call it.
create or replace function public.theme_usage(p_age text)
returns table (theme text, teams bigint)
language sql
stable
security definer
set search_path = public
as $$
  select t.season ->> 'theme' as theme, count(*) as teams
  from public.teams t
  where public.is_admin() and t.age_group = p_age and t.season ->> 'theme' is not null
  group by 1;
$$;
revoke all on function public.theme_usage(text) from public;
grant execute on function public.theme_usage(text) to authenticated;
