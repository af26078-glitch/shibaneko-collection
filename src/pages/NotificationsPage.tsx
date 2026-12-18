import { Award, Bell, Heart, MessageCircle, RefreshCw, Settings, Trophy } from 'lucide-react';
import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { PhotoImage } from '../components/photo/PhotoImage';
import { Avatar } from '../components/ui/Avatar';
import { Button } from '../components/ui/Button';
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

function Message({ n }: { n: AppNotification }) {
  const who = n.actor ? <strong>{n.actor.username}</strong> : null;
  switch (n.type) {
    case 'like':
      return <>{who} さんがあなたの写真にいいねしました</>;
    case 'comment':
      return (
        <>
          {who} さんがコメントしました：<span className={styles.quote}>{n.text}</span>
        </>
      );
    case 'badge':
      return (
        <>
          称号「<strong>{n.text}</strong>」を獲得しました
        </>
      );
    case 'contest':
      return (
        <>
          新しい企画「<strong>{n.text}</strong>」が始まりました
        </>
      );
  }
}

/** 左側の丸：人のアバター、または種類ごとのアイコン */
function Leading({ n }: { n: AppNotification }) {
  if (n.actor) {
    const Mark = n.type === 'like' ? Heart : MessageCircle;
    return (
      <span className={styles.leading}>
        <Avatar username={n.actor.username} url={n.actor.avatarUrl} size={44} />
        <span className={[styles.mark, n.type === 'like' ? styles.markLike : styles.markComment].join(' ')}>
          <Mark size={11} fill={n.type === 'like' ? 'currentColor' : 'none'} strokeWidth={2.6} />
        </span>
      </span>
    );
  }
  const Icon = n.type === 'badge' ? Award : Trophy;
  return (
    <span className={[styles.leading, styles.iconCircle].join(' ')}>
      <Icon size={22} />
    </span>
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

  return (
    <div className={`${page.page} ${page.narrow}`}>
      <div className={styles.head}>
        <div>
          <p className={page.eyebrow}>NOTICE</p>
          <h1 className={page.title}>通知</h1>
        </div>
        <Link to="/notifications/settings" className={styles.settingsLink}>
          <Settings size={16} aria-hidden />
          通知の設定
        </Link>
      </div>

      <div className={styles.body}>
        {loading ? (
          <div className={page.center}>
            <Spinner label="読み込み中…" />
          </div>
        ) : error ? (
          <EmptyState icon={RefreshCw} tone="error" title="通知を読み込めませんでした" description={error} action={<Button variant="secondary" onClick={reload}>もう一度読み込む</Button>} />
        ) : data && data.length > 0 ? (
          <ul className={styles.list}>
            {data.map((n) => (
              <li key={n.id}>
                <Link to={linkOf(n)} className={[styles.item, !n.read && styles.unread].filter(Boolean).join(' ')}>
                  <Leading n={n} />
                  <span className={styles.text}>
                    <span className={styles.message}>
                      <Message n={n} />
                    </span>
                    <span className={styles.meta}>
                      <time dateTime={n.createdAt}>{formatRelativeTime(n.createdAt)}</time>
                      {n.isSample && <span className={styles.sample}>{api.serverPush ? 'テスト' : 'サンプル'}</span>}
                      {!n.read && <span className={styles.newDot} aria-label="未読" />}
                    </span>
                  </span>
                  {n.post && (
                    <span className={styles.thumb}>
                      <PhotoImage src={n.post.imageUrl} width={1} height={1} alt="" rounded={false} />
                    </span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState icon={Bell} title="通知はまだありません" description="写真にいいねやコメントがつくと、ここでお知らせします。" />
        )}
      </div>
    </div>
  );
}
