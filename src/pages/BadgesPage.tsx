import { LogIn, RefreshCw } from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import { BadgeList } from '../components/profile/BadgeList';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { Spinner } from '../components/ui/Spinner';
import { useAsync } from '../hooks/useAsync';
import { api } from '../lib/api';
import page from './Page.module.css';
import styles from './BadgesPage.module.css';

/** バッジ（称号）の一覧。Figma の「バッジ」画面にあわせて、下のタブから開く */
export function BadgesPage() {
  const { user } = useAuth();
  const badges = useAsync(async () => {
    if (!user) return null;
    const [all, mine] = await Promise.all([api.listBadges(), api.listUserBadges(user.id)]);
    return { all, mine };
  }, [user?.id]);

  if (!user) {
    return (
      <div className={page.page}>
        <EmptyState icon={LogIn} title="ログインが必要です" description="バッジを見るにはログインしてください。" />
      </div>
    );
  }

  const got = badges.data?.mine.length ?? 0;
  const total = badges.data?.all.length ?? 0;

  return (
    <div className={`${page.page} ${page.narrow}`}>
      <p className={page.eyebrow}>BADGES</p>
      <h1 className={page.title}>バッジ</h1>
      <p className={page.lead}>写真の投稿や応援など、いろいろな参加のしかたで集まります。競争ではなく、記念のコレクションです。</p>

      {badges.loading ? (
        <div className={page.center}>
          <Spinner label="読み込み中…" />
        </div>
      ) : badges.error ? (
        <EmptyState
          icon={RefreshCw}
          tone="error"
          title="バッジを読み込めませんでした"
          description={badges.error}
          action={<Button variant="secondary" onClick={badges.reload}>もう一度読み込む</Button>}
        />
      ) : (
        badges.data && (
          <>
            <div className={styles.progress} aria-label={`${total}個中${got}個を獲得`}>
              <span className={styles.progressText}>
                <strong>{got}</strong> / {total} 個
              </span>
              <span className={styles.bar}>
                <span className={styles.fill} style={{ width: `${total ? (got / total) * 100 : 0}%` }} />
              </span>
            </div>
            <div className={styles.list}>
              <BadgeList all={badges.data.all} acquired={badges.data.mine} showLocked />
            </div>
          </>
        )
      )}
    </div>
  );
}
