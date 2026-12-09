-- Coach feedback 6 (decision 0067): an optional picture of the screen. Safe to run twice.
-- A private Storage bucket (never public: files are read only through short signed links Brett's page asks for),
-- JPEG only, 1.5 MB at most. A coach can add a file only under her own folder (<her user id>/...); only Brett can
-- read or remove one. The feedback row can't be updated by a coach, so the path is attached by a function that
-- checks the row is hers, has no picture yet, and that the path is exactly <her id>/<feedback id>.jpg.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('feedback-screenshots', 'feedback-screenshots', false, 1572864, array['image/jpeg'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "coaches add their feedback picture" on storage.objects;
create policy "coaches add their feedback picture" on storage.objects for insert to authenticated
  with check (bucket_id = 'feedback-screenshots' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "analytics viewers read feedback pictures" on storage.objects;
create policy "analytics viewers read feedback pictures" on storage.objects for select to authenticated
  using (bucket_id = 'feedback-screenshots' and public.can_see_analytics());

drop policy if exists "analytics viewers remove feedback pictures" on storage.objects;
create policy "analytics viewers remove feedback pictures" on storage.objects for delete to authenticated
  using (bucket_id = 'feedback-screenshots' and public.can_see_analytics());

create or replace function public.feedback_attach_screenshot(fid uuid, p text)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare n int;
begin
  if auth.uid() is null or p is distinct from (auth.uid()::text || '/' || fid::text || '.jpg') then
    return false;
  end if;
  update public.feedback set screenshot_path = p
   where id = fid and user_id = auth.uid() and screenshot_path is null;
  get diagnostics n = row_count;
  return n = 1;
end;
$$;
revoke all on function public.feedback_attach_screenshot(uuid, text) from public, anon;
grant execute on function public.feedback_attach_screenshot(uuid, text) to authenticated;
