-- Run after 0001, in a Supabase project. Vanilla Postgres has no storage schema.
-- Progress photos are private. The object name starts with the client id: {client_id}/front.jpg

insert into storage.buckets (id, name, public)
values ('progress-photos', 'progress-photos', false)
on conflict (id) do nothing;

create policy progress_photos_read on storage.objects
  for select using (
    bucket_id = 'progress-photos'
    and (
      public.is_coach()
      or (storage.foldername(name))[1] = public.app_user_id()
    )
  );

create policy progress_photos_write on storage.objects
  for insert with check (
    bucket_id = 'progress-photos'
    and (storage.foldername(name))[1] = public.app_user_id()
  );

create policy progress_photos_coach on storage.objects
  for all using (bucket_id = 'progress-photos' and public.is_coach())
  with check (bucket_id = 'progress-photos' and public.is_coach());
