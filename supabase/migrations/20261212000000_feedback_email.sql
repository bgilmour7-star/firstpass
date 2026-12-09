-- Coach feedback 4 (decision 0067): Brett emails the coach from an item, and Firstpass sends one email when an
-- item is closed. Safe to run twice.

-- The coach's email and first name, for Brett only. The address never sits on the feedback row (which a coach
-- can read) and is looked up when he presses Send or Open in my mail app. Nothing for a coach who said not to email.
create or replace function public.feedback_coach_contact(f uuid)
returns table (email text, first_name text)
language sql
stable
security definer
set search_path = ''
as $$
  select u.email::text, nullif(u.raw_user_meta_data ->> 'first_name', '')
  from public.feedback fb
  join auth.users u on u.id = fb.user_id
  where fb.id = f and fb.reply_ok and public.can_see_analytics();
$$;
revoke all on function public.feedback_coach_contact(uuid) from public, anon;
grant execute on function public.feedback_coach_contact(uuid) to authenticated;

-- What was emailed about an item: the subject and how it went out, never the address or the body.
create table if not exists public.feedback_mail (
  id uuid primary key default gen_random_uuid(),
  feedback_id uuid not null references public.feedback (id) on delete cascade,
  kind text not null check (kind in ('reply', 'resolution')),
  via text not null check (via in ('firstpass', 'mail-app', 'copy')),
  subject text not null check (char_length(subject) between 1 and 200),
  created_at timestamptz not null default now()
);
create index if not exists feedback_mail_feedback_idx on public.feedback_mail (feedback_id, created_at);

alter table public.feedback_mail enable row level security;
drop policy if exists "analytics reads feedback mail" on public.feedback_mail;
create policy "analytics reads feedback mail" on public.feedback_mail
  for select using (public.can_see_analytics());
drop policy if exists "analytics logs feedback mail" on public.feedback_mail;
create policy "analytics logs feedback mail" on public.feedback_mail
  for insert with check (public.can_see_analytics());
