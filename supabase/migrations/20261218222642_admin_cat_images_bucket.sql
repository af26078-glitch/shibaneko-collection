-- 管理者機能：猫のプロフィール写真の保存場所（管理者だけが置ける・消せる。表示は公開 URL）
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('cat-images', 'cat-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "猫の写真は管理者が読める" on storage.objects for select to authenticated
  using (bucket_id = 'cat-images' and public.is_admin());
create policy "猫の写真は管理者が置ける" on storage.objects for insert to authenticated
  with check (bucket_id = 'cat-images' and public.is_admin());
create policy "猫の写真は管理者が差し替えられる" on storage.objects for update to authenticated
  using (bucket_id = 'cat-images' and public.is_admin());
create policy "猫の写真は管理者が消せる" on storage.objects for delete to authenticated
  using (bucket_id = 'cat-images' and public.is_admin());
