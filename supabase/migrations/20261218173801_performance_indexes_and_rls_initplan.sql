-- 外部キーに索引を付ける（Supabase の性能チェックの指摘）
create index if not exists comments_user_idx on public.comments (user_id);
create index if not exists contest_entries_post_idx on public.contest_entries (post_id);
create index if not exists contest_entries_user_idx on public.contest_entries (user_id);
create index if not exists contest_pickups_post_idx on public.contest_pickups (post_id);
create index if not exists contest_votes_contest_user_idx on public.contest_votes (contest_id, user_id);
create index if not exists contest_votes_user_idx on public.contest_votes (user_id);
create index if not exists favorites_post_idx on public.favorites (post_id);
create index if not exists notifications_actor_idx on public.notifications (actor_id);
create index if not exists notifications_contest_idx on public.notifications (contest_id);
create index if not exists notifications_post_idx on public.notifications (post_id);
create index if not exists user_badges_badge_idx on public.user_badges (badge_id);

-- RLS のポリシーで auth.uid() を (select auth.uid()) にする（行ごとではなく 1 回だけ評価される。ルールの中身は同じ）
alter policy "自分のプロフィールだけ更新できる" on public.profiles
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));
alter policy "自分の投稿だけ作れる" on public.posts
  with check (user_id = (select auth.uid()));
alter policy "自分の投稿だけ編集できる" on public.posts
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
alter policy "自分の投稿か管理者が削除できる" on public.posts
  using (user_id = (select auth.uid()) or public.is_admin());
alter policy "自分のいいねだけ付けられる" on public.likes
  with check (user_id = (select auth.uid()));
alter policy "自分のいいねだけ外せる" on public.likes
  using (user_id = (select auth.uid()));
alter policy "お気に入りは自分のものだけ読める" on public.favorites
  using (user_id = (select auth.uid()));
alter policy "自分のお気に入りだけ追加できる" on public.favorites
  with check (user_id = (select auth.uid()));
alter policy "自分のお気に入りだけ外せる" on public.favorites
  using (user_id = (select auth.uid()));
alter policy "自分のコメントだけ書ける" on public.comments
  with check (user_id = (select auth.uid()));
alter policy "コメントは本人・投稿者・管理者が削除" on public.comments
  using (
    user_id = (select auth.uid())
    or exists (select 1 from public.posts p where p.id = post_id and p.user_id = (select auth.uid()))
    or public.is_admin()
  );
alter policy "ログインしていれば通報できる" on public.reports
  with check (reporter_id = (select auth.uid()) and status = 'open');
alter policy "自分の写真を受付中のコンテストに応募" on public.contest_entries
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.posts p where p.id = post_id and p.user_id = (select auth.uid()))
    and exists (select 1 from public.contests c where c.id = contest_id and c.status = 'open' and now() between c.starts_at and c.ends_at)
  );
alter policy "自分の応募だけ取り消せる" on public.contest_entries
  using (user_id = (select auth.uid()));
alter policy "投票は自分のものだけ読める" on public.contest_votes
  using (user_id = (select auth.uid()) or public.is_admin());
alter policy "自分の票だけ入れられる" on public.contest_votes
  with check (user_id = (select auth.uid()));
alter policy "自分の票だけ取り消せる" on public.contest_votes
  using (user_id = (select auth.uid()));
alter policy "通知の設定は自分のものだけ読める" on public.notification_preferences
  using (user_id = (select auth.uid()));
alter policy "通知の設定は自分のものだけ変えられる" on public.notification_preferences
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
alter policy "通知は自分あてのものだけ読める" on public.notifications
  using (user_id = (select auth.uid()));
alter policy "自分の通知だけ既読にできる" on public.notifications
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
alter policy "購読は自分のものだけ読める" on public.push_subscriptions
  using (user_id = (select auth.uid()));
alter policy "自分の購読だけ登録できる" on public.push_subscriptions
  with check (user_id = (select auth.uid()));
alter policy "自分の購読だけ消せる" on public.push_subscriptions
  using (user_id = (select auth.uid()));
