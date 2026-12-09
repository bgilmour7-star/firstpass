-- Coach feedback 7 (decision 0067): the morning run's note and drafted reply for each item. Brett only.
-- The run writes with the service role (scripts/feedback.ts); nobody else can write, and a coach can't read it
-- (it sits beside the feedback row, not on it, because a coach can read her own rows). Safe to run twice.
create table if not exists public.feedback_triage (
  feedback_id uuid primary key references public.feedback (id) on delete cascade,
  note text check (note is null or char_length(note) <= 300),
  draft_reply text check (draft_reply is null or char_length(draft_reply) <= 2000),
  triaged_at timestamptz not null default now()
);

alter table public.feedback_triage enable row level security;
drop policy if exists "analytics reads feedback triage" on public.feedback_triage;
create policy "analytics reads feedback triage" on public.feedback_triage
  for select using (public.can_see_analytics());
