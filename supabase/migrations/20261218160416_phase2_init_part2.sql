-- 芝猫あつめ Phase 2（その2）：プッシュ通知の送信・権限・一覧用ビュー・Storage

-- 購読の登録。同じ端末（endpoint）を別のアカウントで使っていたときは、今ログインしている人のものに付け替える
create or replace function public.register_push_subscription(p_endpoint text, p_p256dh text, p_auth text, p_user_agent text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'ログインしてください' using errcode = 'P0001';
  end if;
  if p_endpoint !~ '^https://' or char_length(p_endpoint) > 1000 or char_length(p_p256dh) > 200 or char_length(p_auth) > 100 then
    raise exception '購読の情報が正しくありません' using errcode = 'P0001';
  end if;
  insert into public.push_subscriptions (user_id, endpoint, p256dh, auth, user_agent)
    values (auth.uid(), p_endpoint, p_p256dh, p_auth, left(p_user_agent, 300))
    on conflict (endpoint) do update
      set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth,
          user_agent = excluded.user_agent, created_at = now();
end;
$$;
revoke execute on function public.register_push_subscription(text, text, text, text) from public, anon;
grant execute on function public.register_push_subscription(text, text, text, text) to authenticated;

-- Web Push の鍵（VAPID）。Edge Function が最初に作って保存する。ポリシーなし＝service_role だけが読める
create table public.push_keys (
  id integer primary key default 1 check (id = 1),
  public_key text not null,
  private_key text not null,
  created_at timestamptz not null default now()
);
alter table public.push_keys enable row level security;

-- 通知ができたら Edge Function「push」を呼んで Web Push を送る（pg_net で非同期）
create extension if not exists pg_net with schema extensions;

create table public.app_config (
  key text primary key,
  value text not null
);
alter table public.app_config enable row level security;
-- ポリシーなし（service_role とトリガーだけが読む）。値は公開してよいもの（プロジェクトの URL）だけを入れる

create or replace function public.push_notification()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  base text;
begin
  select value into base from public.app_config where key = 'functions_url';
  if base is null then
    return new;
  end if;
  perform net.http_post(
    url := base || '/push',
    body := jsonb_build_object('notification_id', new.id),
    headers := jsonb_build_object('Content-Type', 'application/json')
  );
  return new;
end;
$$;
create trigger push_notification after insert on public.notifications for each row execute function public.push_notification();

------------------------------------------------------------
-- Data API から使えるようにする（プロジェクトの「新しいテーブルに自動で許可」がオフでも動くように）
-- 実際に読み書きできる行は、上の RLS のポリシーで決まる
------------------------------------------------------------
grant usage on schema public to anon, authenticated;
grant select on public.allowed_email_domains to anon, authenticated;
grant select on public.profiles, public.cats, public.campus_areas, public.badges, public.user_badges,
  public.contests, public.contest_entries, public.contest_pickups to authenticated;
grant update on public.profiles, public.cats, public.contests, public.reports, public.notification_preferences to authenticated;
grant insert on public.cats, public.contests, public.contest_pickups, public.reports to authenticated;
grant delete on public.contest_pickups to authenticated;
grant select, insert, update, delete on public.posts to authenticated;
grant select, insert, delete on public.likes, public.favorites, public.comments, public.contest_entries,
  public.contest_votes, public.push_subscriptions to authenticated;
grant select on public.reports, public.notification_preferences, public.notifications to authenticated;
grant all on all tables in schema public to service_role;
grant execute on function public.is_admin() to authenticated;

------------------------------------------------------------
-- 一覧表示用のビューと関数（呼び出した人の権限で動く）
------------------------------------------------------------
create view public.post_feed with (security_invoker = true) as
select
  p.*,
  pr.username as author_username,
  pr.avatar_url as author_avatar_url,
  c.name as cat_name,
  (select count(*) from public.likes l where l.post_id = p.id)::integer as like_count,
  (select count(*) from public.comments cm where cm.post_id = p.id)::integer as comment_count,
  exists (select 1 from public.likes l where l.post_id = p.id and l.user_id = auth.uid()) as liked_by_me,
  exists (select 1 from public.favorites f where f.post_id = p.id and f.user_id = auth.uid()) as favorited_by_me
from public.posts p
join public.profiles pr on pr.id = p.user_id
left join public.cats c on c.id = p.cat_id;

grant select on public.post_feed to authenticated;

create or replace function public.area_summary()
returns table (area_id text, count integer, latest_at timestamptz)
language sql
stable
security invoker
set search_path = ''
as $$
  select p.area_id, count(*)::integer, max(p.created_at)
  from public.posts p
  where p.area_id is not null
  group by p.area_id;
$$;
grant execute on function public.area_summary() to authenticated;

------------------------------------------------------------
-- Storage：投稿画像・プロフィール画像
------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('post-images', 'post-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('avatars', 'avatars', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- 自分のフォルダの画像は読める（Storage API で消すときに必要。表示は公開 URL で行う）
create policy "自分の投稿画像を読める" on storage.objects for select to authenticated
  using (bucket_id = 'post-images' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));
create policy "自分のプロフィール画像を読める" on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
-- 保存先は「自分の id/ファイル名」だけ。自分のフォルダにだけ置けて、自分のものだけ消せる（管理者は投稿画像を消せる）
create policy "自分のフォルダに投稿画像を置ける" on storage.objects for insert to authenticated
  with check (bucket_id = 'post-images' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "自分の投稿画像だけ消せる" on storage.objects for delete to authenticated
  using (bucket_id = 'post-images' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));
create policy "自分のフォルダにプロフィール画像を置ける" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "自分のプロフィール画像だけ差し替えられる" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "自分のプロフィール画像だけ消せる" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

-- 投稿を消したときの画像は、アプリが Storage API で消す（Supabase は SQL から Storage のファイルを消せない）
