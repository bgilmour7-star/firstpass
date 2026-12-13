-- Several links on a drill request (decision 0069). Safe to run twice. Additive: the deployed code from before
-- this change ignores the new column, so this can run before the merge.
-- `links` is a list of { url, kind: 'video' | 'page', provider, videoId? }. The old `link` column stays and holds
-- the first link, so anything that still reads it keeps working. RLS is unchanged: the table's policies are per row.

alter table public.drill_requests add column if not exists links jsonb not null default '[]'::jsonb;

alter table public.drill_requests drop constraint if exists drill_requests_links_valid;
alter table public.drill_requests add constraint drill_requests_links_valid
  check (jsonb_typeof(links) = 'array' and jsonb_array_length(links) <= 5);
