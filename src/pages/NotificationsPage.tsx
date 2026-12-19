import { Bell, RefreshCw, Settings, Trophy } from 'lucide-react';
import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { PageHeader, headerIconClass } from '../components/layout/PageHeader';
import { PhotoImage } from '../components/photo/PhotoImage';
import { Avatar } from '../components/ui/Avatar';
import { Button } from '../components/ui/Button';
import { CatIcon } from '../components/ui/CatIcon';
import { EmptyState } from '../components/ui/EmptyState';
import { Spinner } from '../components/ui/Spinner';
import { useAsync } from '../hooks/useAsync';
import { api } from '../lib/api';
import type { AppNotification } from '../lib/api';
import { formatRelativeTime } from '../lib/format';
import { NOTIFICATION_ARRIVED_EVENT } from '../lib/push';
import page from './Page.module.css';
import styles from './NotificationsPage.module.css';

/** 通知の行き先 */
function linkOf(n: AppNotification): string {
  if (n.post) return `/posts/${n.post.id}`;
  if (n.type === 'badge') return '/me';
  return '/contests';
}

function message(n: AppNotification): string {
  const who = n.actor?.username ?? '';
  switch (n.type) {
    case 'like':
      return `${who} さんが、あなたの写真にいいねしました`;
    case 'comment':
      return `${who} さんからコメント「${n.text}」`;
    case 'badge':
      return `バッジ「${n.text}」をもらいました`;
    case 'contest':
      return `新しい企画「${n.text}」がはじまりました`;
  }
}

function Item({ n }: { n: AppNotification }) {
  return (
    <li>
      <Link to={linkOf(n)} className={[styles.item, !n.read && styles.unread].filter(Boolean).join(' ')}>
        {n.actor ? (
          <Avatar username={n.actor.username} url={n.actor.avatarUrl} size={44} />
        ) : (
          <span className={styles.iconCircle}>{n.type === 'badge' ? <CatIcon name="rosette" /> : <Trophy size={22} aria-hidden />}</span>
        )}
        <span className={styles.text}>
          <span className={styles.message}>{message(n)}</span>
          <span className={styles.meta}>
            <time dateTime={n.createdAt}>{formatRelativeTime(n.createdAt)}</time>
            {n.isSample && <span>・{api.serverPush ? 'テスト' : 'サンプル'}</span>}
          </span>
        </span>
        {n.post && (
          <span className={styles.thumb}>
            <PhotoImage src={n.post.imageUrl} width={1} height={1} alt="" rounded={false} />
          </span>
        )}
        {!n.read && <span className={styles.newDot} role="img" aria-label="未読" />}
      </Link>
    </li>
  );
}

export function NotificationsPage() {
  const { data, error, loading, reload } = useAsync(() => api.listNotifications(), []);

  // 新しい通知が届いたら一覧を読み直す
  useEffect(() => {
    window.addEventListener(NOTIFICATION_ARRIVED_EVENT, reload);
    return () => window.removeEventListener(NOTIFICATION_ARRIVED_EVENT, reload);
  }, [reload]);

  // 一覧を表示したら既読にする（表示中の「未読」の印はこの画面を開いている間は残す）
  useEffect(() => {
    if (data && data.some((n) => !n.read)) {
      void api.markNotificationsRead().then(() => window.dispatchEvent(new Event('notifications:read')));
    }
  }, [data]);

  const unread = data?.filter((n) => !n.read) ?? [];
  const read = data?.filter((n) => n.read) ?? [];

  return (
    <div className={`${page.page} ${page.narrow}`}>
      <PageHeader title="通知">
        <Link to="/notifications/settings" className={headerIconClass} aria-label="通知の設定">
          <Settings size={22} aria-hidden />
        </Link>
      </PageHeader>

      <div className={styles.body}>
        {loading ? (
          <div className={page.center}>
            <Spinner label="読み込み中…" />
          </div>
        ) : error ? (
          <EmptyState icon={RefreshCw} tone="error" title="通知を読み込めませんでした" description={error} action={<Button variant="secondary" onClick={reload}>もう一度読み込む</Button>} />
        ) : data && data.length > 0 ? (
          <>
            {unread.length > 0 && (
              <ul className={styles.list}>
                {unread.map((n) => (
                  <Item key={n.id} n={n} />
                ))}
              </ul>
            )}
            {unread.length > 0 && read.length > 0 && <h2 className={styles.older}>まえのお知らせ</h2>}
            <ul className={styles.list}>
              {read.map((n) => (
                <Item key={n.id} n={n} />
              ))}
            </ul>
          </>
        ) : (
          <EmptyState icon={Bell} title="通知はまだありません" description="写真にいいねやコメントがつくと、ここでお知らせします。" />
        )}
      </div>
    </div>
  );
}
