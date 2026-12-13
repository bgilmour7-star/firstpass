-- Practice type gains Game (decision 0059, 0074 follow-up): a coach can set a session as a game.
-- Safe to run twice. RLS is unchanged (same table); existing rows keep their type.
alter table public.practices drop constraint if exists practices_type_check;
alter table public.practices add constraint practices_type_check check (type in ('skills', 'scrimmage', 'game', 'shared'));
