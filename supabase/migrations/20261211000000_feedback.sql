-- Coach feedback (decision 0067). Safe to run twice.
-- A coach sends a bug, an idea or "this is confusing" from anywhere in the app. Brett reads it in
-- Admin → Feedback. Team and page details only: never a child's name.

create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  team_id uuid references public.teams (id) on delete set null,
  kind text not null check (kind in ('broken', 'idea', 'confusing')),
  body text not null check (char_length(body) between 5 and 2000),
  page_path text not null default '/' check (char_length(page_path) <= 200 and page_path like '/%'),
  device text not null default '' check (char_length(device) <= 120),
  app_version text not null default '' check (char_length(app_version) <= 40),
  -- Later: a picture of the screen in a private Storage bucket (PR 5).
  screenshot_path text check (screenshot_path is null or char_length(screenshot_path) <= 300),
  -- The coach said it's OK to email her about this.
  reply_ok boolean not null default true,
  status text not null default 'new' check (status in ('new', 'triaged', 'planned', 'done', 'answered', 'declined')),
  -- Brett's note, sent with Done, Answered or Won't do.
  coach_note text check (coach_note is null or char_length(coach_note) <= 1000),
  themes text[] not null default '{}',
  github_issue int check (github_issue is null or github_issue > 0),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolution_emailed_at timestamptz
);
create index if not exists feedback_user on public.feedback (user_id, created_at desc);
create index if not exists feedback_open on public.feedback (created_at desc) where status in ('new', 'triaged', 'planned');

-- At most 10 a day per coach (America/Vancouver day). Counted outside RLS so the insert policy can use it.
create or replace function public.feedback_today(u uuid)
returns int language sql stable security definer set search_path = ''
as $$
  select count(*)::int from public.feedback f
  where f.user_id = u and f.created_at >= (date_trunc('day', now() at time zone 'America/Vancouver') at time zone 'America/Vancouver');
$$;
revoke all on function public.feedback_today(uuid) from public, anon;
grant execute on function public.feedback_today(uuid) to authenticated;

alter table public.feedback enable row level security;

drop policy if exists "coaches read their own feedback" on public.feedback;
create policy "coaches read their own feedback" on public.feedback
  for select using (user_id = auth.uid() or public.can_see_analytics());

drop policy if exists "coaches send feedback" on public.feedback;
create policy "coaches send feedback" on public.feedback
  for insert with check (
    user_id = auth.uid()
    and (team_id is null or public.is_team_member(team_id))
    and status = 'new'
    and screenshot_path is null and coach_note is null and github_issue is null
    and themes = '{}' and resolved_at is null and resolution_emailed_at is null
    and public.feedback_today(auth.uid()) < 10
  );

-- Only Brett triages (status, note, themes, ticket number).
drop policy if exists "brett triages feedback" on public.feedback;
create policy "brett triages feedback" on public.feedback
  for update using (public.can_see_analytics()) with check (public.can_see_analytics());
