-- 近くの猫の目撃通知：投稿の位置（任意）、通知の設定、通知の履歴
-- 既存のデータは変えない（追加する列は空か初期値で始まる）。利用者の現在地は DB に送らず、距離は端末の中で計算する。

------------------------------------------------------------
-- 投稿の位置：投稿者が「今いる場所も記録する」をオンにしたときだけ入る
------------------------------------------------------------
alter table public.posts
  add column latitude double precision,
  add column longitude double precision,
  -- 片方だけは不可。自宅などを記録しないよう、キャンパスのまわりだけ（src/lib/geo.ts の CAMPUS_BOUNDS と同じ値）
  add constraint posts_location_check check (
    (latitude is null and longitude is null)
    or (latitude is not null and longitude is not null
        and latitude between 35.9485 and 35.9565 and longitude between 139.651 and 139.6585)
  );
create index posts_recent_location_idx on public.posts (created_at desc) where latitude is not null;

-- 緯度・経度は、投稿の表から直接は読めないようにする（読めるのは下の recent_sightings の 1 時間分だけ）。
-- 注意：今後 posts に列を足すときは、その列の select もここと同じように許可する
revoke select on public.posts from authenticated;
grant select (id, user_id, cat_id, image_path, image_width, image_height, caption, taken_on, area_id, created_at, updated_at)
  on public.posts to authenticated;

-- 1 時間以内の、場所つきの目撃投稿（src/lib/geo.ts の SIGHTING_MAX_AGE_MS と合わせる）
create function public.recent_sightings()
returns table (post_id uuid, user_id uuid, cat_name text, latitude double precision, longitude double precision, created_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.user_id, c.name, p.latitude, p.longitude, p.created_at
  from public.posts p
  left join public.cats c on c.id = p.cat_id and c.is_active
  where p.latitude is not null
    and p.created_at > now() - interval '1 hour'
    and p.created_at <= now()
  order by p.created_at desc
  limit 200;
$$;
revoke execute on function public.recent_sightings() from public, anon;
grant execute on function public.recent_sightings() to authenticated;

------------------------------------------------------------
-- 通知の設定：既存の notification_preferences に足す（最初はオフ・300m）
------------------------------------------------------------
alter table public.notification_preferences
  add column location_enabled boolean not null default false,
  add column nearby_enabled boolean not null default false,
  add column nearby_radius integer not null default 300 check (nearby_radius in (100, 300, 500)),
  add constraint nearby_needs_location check (location_enabled or not nearby_enabled);

------------------------------------------------------------
-- 通知の履歴：同じ投稿を二度知らせない（端末やタブが違っても 1 回だけ）
------------------------------------------------------------
create table public.nearby_notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  post_id uuid not null references public.posts (id) on delete cascade,
  notified_at timestamptz not null default now(),
  unique (user_id, post_id)
);
create index nearby_notifications_post_idx on public.nearby_notifications (post_id);
alter table public.nearby_notifications enable row level security;
create policy "近くの通知の履歴は自分のものだけ読める" on public.nearby_notifications for select to authenticated
  using (user_id = (select auth.uid()));
create policy "近くの通知の履歴は自分のものだけ作れる" on public.nearby_notifications for insert to authenticated
  with check (user_id = (select auth.uid()));
grant select, insert on public.nearby_notifications to authenticated;
grant all on public.nearby_notifications to service_role;
