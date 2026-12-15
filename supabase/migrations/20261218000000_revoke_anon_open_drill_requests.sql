-- open_drill_requests(t) counts a team's open drill requests for the insert policy on
-- drill_requests, so only signed-in coaches need it. Postgres grants execute to everyone
-- by default, which let a signed-out caller read any team's count through the API.
-- Safe to run twice.
revoke execute on function public.open_drill_requests(uuid) from public, anon;
grant execute on function public.open_drill_requests(uuid) to authenticated;
