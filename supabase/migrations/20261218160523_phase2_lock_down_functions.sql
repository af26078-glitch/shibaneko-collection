-- トリガー用の関数は API から呼べないようにする（トリガーとしてはそのまま動く）
revoke execute on function
  public.award_first_post(), public.award_likes_given(), public.check_contest_vote(), public.check_email_domain(),
  public.handle_new_user(), public.notify_badge(), public.notify_comment(), public.notify_contest_open(),
  public.notify_like(), public.push_notification(), public.check_post_taken_on(), public.set_updated_at()
from public, anon, authenticated;
-- is_admin は RLS の中で使うのでログインした人だけ実行できる
revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;
-- area_summary はログインした人だけ
revoke execute on function public.area_summary() from public, anon;
grant execute on function public.area_summary() to authenticated;
