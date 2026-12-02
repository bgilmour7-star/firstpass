-- Practice type (decision 0059): Skills, Scrimmage or Shared ice. A new plan copies the last practice
-- of the same type. Existing practices are Skills. Safe to run twice. RLS is unchanged (same table).
alter table public.practices add column if not exists type text not null default 'skills';
alter table public.practices drop constraint if exists practices_type_check;
alter table public.practices add constraint practices_type_check check (type in ('skills', 'scrimmage', 'shared'));
