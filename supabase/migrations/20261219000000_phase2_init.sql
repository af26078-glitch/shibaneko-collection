-- 芝猫あつめ Phase 2：基本のテーブル・権限（RLS）・トリガー・Storage
-- 方針
-- - すべてのテーブルで RLS を有効にする。閲覧はログインしたユーザーだけ（学内向けのため）
-- - 書き込みは本人の行だけ。管理者は admin_users にいる人（SQL Editor からだけ追加できる）
-- - 通知（notifications）はトリガーだけが作る。利用者が直接は作れない
-- - 正確な地点・座標は保存しない。場所は campus_areas の大まかなエリアだけ

------------------------------------------------------------
-- 管理者・大学メールのドメイン
------------------------------------------------------------
create table public.admin_users (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.admin_users enable row level security;
-- ポリシーを作らない＝一般ユーザーは読めず、追加もできない（service_role だけが操作できる）

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.admin_users a where a.user_id = auth.uid());
$$;

create table public.allowed_email_domains (
  domain text primary key check (domain = lower(domain) and domain ~ '^[a-z0-9.-]+\.[a-z]{2,}$'),
  created_at timestamptz not null default now()
);
alter table public.allowed_email_domains enable row level security;
-- 登録画面で「使えるドメイン」を案内するため、誰でも読める（書き込みは service_role のみ）
create policy "ドメインは誰でも読める" on public.allowed_email_domains for select using (true);

-- 登録前にドメインを確かめる。テーブルが空のあいだは、すべて拒否する
create or replace function public.check_email_domain()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  d text := lower(split_part(new.email, '@', 2));
begin
  if new.email is null or not exists (select 1 from public.allowed_email_domains a where a.domain = d) then
    raise exception 'このメールアドレスでは登録できません（大学のメールアドレスを使ってください）'
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger check_email_domain
  before insert on auth.users
  for each row execute function public.check_email_domain();

------------------------------------------------------------
-- プロフィール
------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null unique check (char_length(username) between 3 and 30 and username ~ '^[A-Za-z0-9_.]+$'),
  avatar_url text,
  bio text not null default '' check (char_length(bio) <= 160),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
create policy "プロフィールはログインしていれば読める" on public.profiles for select to authenticated using (true);
create policy "自分のプロフィールだけ更新できる" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
create trigger profiles_updated_at before update on public.profiles for each row execute function public.set_updated_at();

-- 登録したらプロフィールを作る。ユーザー名は登録画面で入れたもの（使えなければ user_ + id の先頭）
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  wanted text := coalesce(new.raw_user_meta_data ->> 'username', '');
  fallback text := 'user_' || substr(replace(new.id::text, '-', ''), 1, 10);
begin
  if wanted !~ '^[A-Za-z0-9_.]{3,30}$' or exists (select 1 from public.profiles p where p.username = wanted) then
    wanted := fallback;
  end if;
  insert into public.profiles (id, username) values (new.id, wanted);
  insert into public.notification_preferences (user_id) values (new.id);
  return new;
end;
$$;

------------------------------------------------------------
-- 猫・エリア
------------------------------------------------------------
create table public.cats (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 30),
  description text check (char_length(description) <= 1000),
  features text check (char_length(features) <= 500),
  personality text check (char_length(personality) <= 500),
  main_image_url text,
  first_recorded_on date,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.cats enable row level security;
create policy "猫を読む（非表示は管理者だけ）" on public.cats for select to authenticated
  using (is_active or public.is_admin());
create policy "猫は管理者だけが追加できる" on public.cats for insert to authenticated with check (public.is_admin());
create policy "猫は管理者だけが編集できる" on public.cats for update to authenticated using (public.is_admin()) with check (public.is_admin());
create trigger cats_updated_at before update on public.cats for each row execute function public.set_updated_at();

-- 初期データ：トラの1匹（名前以外は空。架空の情報は入れない）
insert into public.cats (name) values ('トラ');

-- 大まかなエリア（地図上の形は src/lib/areas.ts。id はアプリと同じ）
create table public.campus_areas (
  id text primary key,
  code text not null unique,
  name text not null,
  sort integer not null
);
alter table public.campus_areas enable row level security;
create policy "エリアはログインしていれば読める" on public.campus_areas for select to authenticated using (true);
insert into public.campus_areas (id, code, name, sort) values
  ('area-f', 'A', 'スクールバス乗り場（東大宮駅行き）', 1),
  ('area-g', 'B', 'スクールバス乗り場（岩槻駅行き）', 2),
  ('area-e', 'C', '生協・東側', 3),
  ('area-d', 'D', '2〜3号館まわり', 4),
  ('area-c', 'E', '図書館・芝生広場まわり', 5),
  ('area-b', 'F', 'テニスコート・北側', 6),
  ('area-a', 'G', 'グラウンド・西側', 7);

------------------------------------------------------------
-- 投稿・いいね・お気に入り・コメント・通報
------------------------------------------------------------
create table public.posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  cat_id uuid references public.cats (id) on delete set null,
  -- Storage（post-images）の中のパス。先頭は投稿者の id
  image_path text not null unique,
  image_width integer not null check (image_width between 1 and 10000),
  image_height integer not null check (image_height between 1 and 10000),
  caption text not null default '' check (char_length(caption) <= 300),
  taken_on date,
  area_id text references public.campus_areas (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (split_part(image_path, '/', 1) = user_id::text)
);
create index posts_created_at_idx on public.posts (created_at desc);
create index posts_user_idx on public.posts (user_id, created_at desc);
create index posts_cat_idx on public.posts (cat_id, created_at desc);
create index posts_area_idx on public.posts (area_id, created_at desc);
alter table public.posts enable row level security;
create policy "投稿はログインしていれば読める" on public.posts for select to authenticated using (true);
create policy "自分の投稿だけ作れる" on public.posts for insert to authenticated with check (user_id = auth.uid());
create policy "自分の投稿だけ編集できる" on public.posts for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "自分の投稿か管理者が削除できる" on public.posts for delete to authenticated using (user_id = auth.uid() or public.is_admin());
create trigger posts_updated_at before update on public.posts for each row execute function public.set_updated_at();

-- 撮影日に未来の日付は入れられない（日本時間で判定）
create or replace function public.check_post_taken_on()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.taken_on is not null and new.taken_on > (now() at time zone 'Asia/Tokyo')::date then
    raise exception '撮影日に未来の日付は選べません' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
create trigger check_post_taken_on before insert or update of taken_on on public.posts
  for each row execute function public.check_post_taken_on();

create table public.likes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  post_id uuid not null references public.posts (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, post_id)
);
create index likes_post_idx on public.likes (post_id);
alter table public.likes enable row level security;
create policy "いいねはログインしていれば読める" on public.likes for select to authenticated using (true);
create policy "自分のいいねだけ付けられる" on public.likes for insert to authenticated with check (user_id = auth.uid());
create policy "自分のいいねだけ外せる" on public.likes for delete to authenticated using (user_id = auth.uid());

create table public.favorites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  post_id uuid not null references public.posts (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, post_id)
);
create index favorites_user_idx on public.favorites (user_id, created_at desc);
alter table public.favorites enable row level security;
create policy "お気に入りは自分のものだけ読める" on public.favorites for select to authenticated using (user_id = auth.uid());
create policy "自分のお気に入りだけ追加できる" on public.favorites for insert to authenticated with check (user_id = auth.uid());
create policy "自分のお気に入りだけ外せる" on public.favorites for delete to authenticated using (user_id = auth.uid());

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  post_id uuid not null references public.posts (id) on delete cascade,
  content text not null check (char_length(btrim(content)) between 1 and 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index comments_post_idx on public.comments (post_id, created_at);
alter table public.comments enable row level security;
create policy "コメントはログインしていれば読める" on public.comments for select to authenticated using (true);
create policy "自分のコメントだけ書ける" on public.comments for insert to authenticated with check (user_id = auth.uid());
-- 自分のコメント・自分の写真についたコメント（不適切なものへの対応）・管理者
create policy "コメントは本人・投稿者・管理者が削除" on public.comments for delete to authenticated
  using (
    user_id = auth.uid()
    or exists (select 1 from public.posts p where p.id = post_id and p.user_id = auth.uid())
    or public.is_admin()
  );
create trigger comments_updated_at before update on public.comments for each row execute function public.set_updated_at();

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  target_type text not null check (target_type in ('post', 'comment')),
  target_id uuid not null,
  reason text not null check (char_length(btrim(reason)) between 1 and 500),
  status text not null default 'open' check (status in ('open', 'resolved', 'dismissed')),
  created_at timestamptz not null default now(),
  unique (reporter_id, target_type, target_id)
);
alter table public.reports enable row level security;
create policy "通報は管理者だけが読める" on public.reports for select to authenticated using (public.is_admin());
create policy "ログインしていれば通報できる" on public.reports for insert to authenticated
  with check (reporter_id = auth.uid() and status = 'open');
create policy "通報の対応は管理者だけ" on public.reports for update to authenticated using (public.is_admin()) with check (public.is_admin());

------------------------------------------------------------
-- コンテスト・企画（Phase 3 で画面を作る。表と制約は先に用意する）
------------------------------------------------------------
create table public.contests (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 60),
  description text not null default '' check (char_length(description) <= 1000),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status text not null default 'draft' check (status in ('draft', 'open', 'closed')),
  max_votes_per_user integer not null default 1 check (max_votes_per_user >= 1),
  allow_self_vote boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at > starts_at)
);
alter table public.contests enable row level security;
create policy "公開中・終了したコンテストは読める" on public.contests for select to authenticated
  using (status <> 'draft' or public.is_admin());
create policy "コンテストは管理者だけが作れる" on public.contests for insert to authenticated with check (public.is_admin());
create policy "コンテストは管理者だけが編集できる" on public.contests for update to authenticated using (public.is_admin()) with check (public.is_admin());
create trigger contests_updated_at before update on public.contests for each row execute function public.set_updated_at();

create table public.contest_entries (
  id uuid primary key default gen_random_uuid(),
  contest_id uuid not null references public.contests (id) on delete cascade,
  post_id uuid not null references public.posts (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (contest_id, post_id)
);
alter table public.contest_entries enable row level security;
create policy "応募はログインしていれば読める" on public.contest_entries for select to authenticated using (true);
create policy "自分の写真を受付中のコンテストに応募" on public.contest_entries for insert to authenticated
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.posts p where p.id = post_id and p.user_id = auth.uid())
    and exists (select 1 from public.contests c where c.id = contest_id and c.status = 'open' and now() between c.starts_at and c.ends_at)
  );
create policy "自分の応募だけ取り消せる" on public.contest_entries for delete to authenticated using (user_id = auth.uid());

create table public.contest_votes (
  id uuid primary key default gen_random_uuid(),
  contest_id uuid not null references public.contests (id) on delete cascade,
  entry_id uuid not null references public.contest_entries (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (entry_id, user_id)
);
alter table public.contest_votes enable row level security;
create policy "投票は自分のものだけ読める" on public.contest_votes for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy "自分の票だけ入れられる" on public.contest_votes for insert to authenticated with check (user_id = auth.uid());
create policy "自分の票だけ取り消せる" on public.contest_votes for delete to authenticated using (user_id = auth.uid());

-- 票数の上限・自分の作品への投票・受付期間を DB 側で確かめる
create or replace function public.check_contest_vote()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  c public.contests;
  e public.contest_entries;
  used integer;
begin
  select * into e from public.contest_entries where id = new.entry_id;
  if e.id is null or e.contest_id <> new.contest_id then
    raise exception '投票先が正しくありません' using errcode = 'P0001';
  end if;
  select * into c from public.contests where id = new.contest_id for update;
  if c.status <> 'open' or now() not between c.starts_at and c.ends_at then
    raise exception 'このコンテストは投票を受け付けていません' using errcode = 'P0001';
  end if;
  if not c.allow_self_vote and e.user_id = new.user_id then
    raise exception '自分の作品には投票できません' using errcode = 'P0001';
  end if;
  select count(*) into used from public.contest_votes v where v.contest_id = new.contest_id and v.user_id = new.user_id;
  if used >= c.max_votes_per_user then
    raise exception 'このコンテストで投票できる数の上限に達しています' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
create trigger check_contest_vote before insert on public.contest_votes for each row execute function public.check_contest_vote();

-- 過去の写真を企画で紹介する（新着欄には入れない。表示には撮影日と投稿日を出す）
create table public.contest_pickups (
  id uuid primary key default gen_random_uuid(),
  contest_id uuid not null references public.contests (id) on delete cascade,
  post_id uuid not null references public.posts (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (contest_id, post_id)
);
alter table public.contest_pickups enable row level security;
create policy "ピックアップはログインしていれば読める" on public.contest_pickups for select to authenticated using (true);
create policy "ピックアップは管理者だけが作れる" on public.contest_pickups for insert to authenticated with check (public.is_admin());
create policy "ピックアップは管理者だけが外せる" on public.contest_pickups for delete to authenticated using (public.is_admin());

------------------------------------------------------------
-- 称号
------------------------------------------------------------
create table public.badges (
  id text primary key,
  name text not null,
  description text not null,
  icon text not null check (icon in ('camera', 'heart', 'megaphone', 'flag', 'trophy')),
  condition_type text not null check (condition_type in ('first_post', 'likes_given', 'votes_cast', 'contest_entry', 'contest_winner')),
  sort integer not null default 0
);
alter table public.badges enable row level security;
create policy "称号の一覧はログインしていれば読める" on public.badges for select to authenticated using (true);
insert into public.badges (id, name, description, icon, condition_type, sort) values
  ('b-first-post', 'はじめての投稿', '初めて写真を投稿した', 'camera', 'first_post', 1),
  ('b-fan', '芝猫ファン', '写真に10回いいねした', 'heart', 'likes_given', 2),
  ('b-cheer', '芝猫応援団', 'フォトコンテストで投票した', 'megaphone', 'votes_cast', 3),
  ('b-entry', 'コンテスト参加者', 'フォトコンテストに写真を出した', 'flag', 'contest_entry', 4),
  ('b-best', 'ベストショット投稿者', 'フォトコンテストで最多票を集めた', 'trophy', 'contest_winner', 5);

create table public.user_badges (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  badge_id text not null references public.badges (id) on delete cascade,
  acquired_at timestamptz not null default now(),
  unique (user_id, badge_id)
);
alter table public.user_badges enable row level security;
create policy "獲得した称号はログインしていれば読める" on public.user_badges for select to authenticated using (true);
-- 追加はトリガーだけ（利用者は自分で称号を付けられない）

------------------------------------------------------------
-- 通知・プッシュ通知
------------------------------------------------------------
create table public.notification_preferences (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  comment boolean not null default true,
  "like" boolean not null default true,
  contest boolean not null default true,
  badge boolean not null default true,
  updated_at timestamptz not null default now()
);
alter table public.notification_preferences enable row level security;
create policy "通知の設定は自分のものだけ読める" on public.notification_preferences for select to authenticated using (user_id = auth.uid());
create policy "通知の設定は自分のものだけ変えられる" on public.notification_preferences for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create trigger notification_preferences_updated_at before update on public.notification_preferences
  for each row execute function public.set_updated_at();

-- handle_new_user が notification_preferences を使うので、ここでトリガーをつなぐ
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  type text not null check (type in ('like', 'comment', 'badge', 'contest')),
  actor_id uuid references public.profiles (id) on delete cascade,
  post_id uuid references public.posts (id) on delete cascade,
  contest_id uuid references public.contests (id) on delete cascade,
  text text not null default '',
  is_test boolean not null default false,
  read boolean not null default false,
  -- プッシュ通知を送った日時（同じ通知を二度送らないため）
  pushed_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);
alter table public.notifications enable row level security;
create policy "通知は自分あてのものだけ読める" on public.notifications for select to authenticated using (user_id = auth.uid());
create policy "自分の通知だけ既読にできる" on public.notifications for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
-- 既読以外の列は変えられないようにする
revoke update on public.notifications from authenticated;
grant update (read) on public.notifications to authenticated;

-- いいね → 写真の投稿者へ（自分へのいいねは通知しない）
create or replace function public.notify_like()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner uuid;
begin
  select user_id into owner from public.posts where id = new.post_id;
  if owner is not null and owner <> new.user_id then
    insert into public.notifications (user_id, type, actor_id, post_id) values (owner, 'like', new.user_id, new.post_id);
  end if;
  return new;
end;
$$;
create trigger notify_like after insert on public.likes for each row execute function public.notify_like();

-- コメント → 写真の投稿者へ（本文の冒頭を入れる）
create or replace function public.notify_comment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner uuid;
begin
  select user_id into owner from public.posts where id = new.post_id;
  if owner is not null and owner <> new.user_id then
    insert into public.notifications (user_id, type, actor_id, post_id, text)
      values (owner, 'comment', new.user_id, new.post_id, left(btrim(new.content), 100));
  end if;
  return new;
end;
$$;
create trigger notify_comment after insert on public.comments for each row execute function public.notify_comment();

-- 称号の獲得 → 本人へ
create or replace function public.notify_badge()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.notifications (user_id, type, text)
    select new.user_id, 'badge', b.name from public.badges b where b.id = new.badge_id;
  return new;
end;
$$;
create trigger notify_badge after insert on public.user_badges for each row execute function public.notify_badge();

-- コンテストが受付を始めたら（作成時に open、または draft → open）→ 全員へ
create or replace function public.notify_contest_open()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'open' and (tg_op = 'INSERT' or old.status is distinct from 'open') then
    insert into public.notifications (user_id, type, contest_id, text)
      select p.id, 'contest', new.id, new.title from public.profiles p;
  end if;
  return new;
end;
$$;
create trigger notify_contest_open after insert or update of status on public.contests
  for each row execute function public.notify_contest_open();

-- はじめての投稿で称号を付ける
create or replace function public.award_first_post()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.user_badges (user_id, badge_id) values (new.user_id, 'b-first-post')
    on conflict (user_id, badge_id) do nothing;
  return new;
end;
$$;
create trigger award_first_post after insert on public.posts for each row execute function public.award_first_post();

-- 10 回いいねしたら「芝猫ファン」
create or replace function public.award_likes_given()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select count(*) from public.likes l where l.user_id = new.user_id) >= 10 then
    insert into public.user_badges (user_id, badge_id) values (new.user_id, 'b-fan')
      on conflict (user_id, badge_id) do nothing;
  end if;
  return new;
end;
$$;
create trigger award_likes_given after insert on public.likes for each row execute function public.award_likes_given();

-- テスト通知：自分あてに 1 件作る（通知の設定画面の「テスト通知」）
create or replace function public.send_test_notification(kind text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  new_id uuid;
  recent integer;
begin
  if me is null then
    raise exception 'ログインしてください' using errcode = 'P0001';
  end if;
  if kind not in ('like', 'comment', 'badge', 'contest') then
    raise exception '通知の種類が正しくありません' using errcode = 'P0001';
  end if;
  -- 連打で大量に送られないよう、1 分に 5 件まで
  select count(*) into recent from public.notifications n
    where n.user_id = me and n.is_test and n.created_at > now() - interval '1 minute';
  if recent >= 5 then
    raise exception 'テスト通知は少し時間をおいてから送ってください' using errcode = 'P0001';
  end if;
  insert into public.notifications (user_id, type, actor_id, text, is_test)
    values (
      me,
      kind,
      case when kind in ('like', 'comment') then me end,
      case kind
        when 'comment' then 'テスト通知です。届いていますか？'
        when 'contest' then 'テストのコンテスト'
        when 'badge' then 'テストの称号'
        else ''
      end,
      true
    )
    returning id into new_id;
  return new_id;
end;
$$;
revoke execute on function public.send_test_notification(text) from public, anon;
grant execute on function public.send_test_notification(text) to authenticated;

-- 端末ごとのプッシュ通知の購読
create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  endpoint text not null unique check (endpoint like 'https://%'),
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now()
);
create index push_subscriptions_user_idx on public.push_subscriptions (user_id);
alter table public.push_subscriptions enable row level security;
create policy "購読は自分のものだけ読める" on public.push_subscriptions for select to authenticated using (user_id = auth.uid());
create policy "自分の購読だけ登録できる" on public.push_subscriptions for insert to authenticated with check (user_id = auth.uid());
create policy "自分の購読だけ消せる" on public.push_subscriptions for delete to authenticated using (user_id = auth.uid());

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
