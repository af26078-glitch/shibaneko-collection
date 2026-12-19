import { Bell, ChevronRight, Ellipsis, LogIn, LogOut, RotateCcw, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { headerIconClass } from '../components/layout/PageHeader';
import { ProfileView } from '../components/profile/ProfileView';
import { Button } from '../components/ui/Button';
import { Dialog } from '../components/ui/Dialog';
import { EmptyState } from '../components/ui/EmptyState';
import { api, usingSupabase } from '../lib/api';
import { useAsync } from '../hooks/useAsync';
import { resetPrototypeData } from '../lib/api/mock';
import { toMessage } from '../lib/errors';
import { useToast } from '../components/ui/Toast';
import page from './Page.module.css';
import styles from './MyPage.module.css';

export function MyPage() {
  const { user, signOut } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const toast = useToast();
  // 管理者メニューへの入口（権限そのものは DB 側で確かめる）
  const admin = useAsync(() => (usingSupabase && user ? api.isAdmin() : Promise.resolve(false)), [user?.id]);

  if (!user) {
    return (
      <div className={page.page}>
        <EmptyState icon={LogIn} title="ログインが必要です" description="マイページを見るにはログインしてください。" />
      </div>
    );
  }

  return (
    <>
      <ProfileView
        profile={user}
        isMe
        headerAction={
          <button type="button" className={headerIconClass} onClick={() => setMenuOpen(true)} aria-label="メニュー" aria-haspopup="dialog">
            <Ellipsis size={24} aria-hidden />
          </button>
        }
      />

      <Dialog open={menuOpen} onClose={() => setMenuOpen(false)} title="メニュー">
        <div className={styles.menu}>
          <Link to="/notifications/settings" className={styles.menuItem}>
            <Bell size={20} aria-hidden />
            通知の設定
            <ChevronRight size={18} className={styles.chevron} aria-hidden />
          </Link>
          {admin.data && (
            <Link to="/admin" className={styles.menuItem}>
              <ShieldCheck size={20} aria-hidden />
              管理者メニュー
              <ChevronRight size={18} className={styles.chevron} aria-hidden />
            </Link>
          )}
          {usingSupabase ? (
            <button
              type="button"
              className={styles.menuItem}
              disabled={signingOut}
              onClick={async () => {
                setSigningOut(true);
                try {
                  await signOut();
                } catch (e) {
                  toast(toMessage(e), 'error');
                  setSigningOut(false);
                }
              }}
            >
              <LogOut size={20} aria-hidden />
              {signingOut ? 'ログアウトしています…' : 'ログアウト'}
            </button>
          ) : (
            /* プロトタイプ専用：この端末に保存したデータを消す */
            <button
              type="button"
              className={styles.menuItem}
              onClick={() => {
                setMenuOpen(false);
                setResetOpen(true);
              }}
            >
              <RotateCcw size={20} aria-hidden />
              データをリセット
            </button>
          )}
        </div>
      </Dialog>

      <Dialog
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title="データをリセットしますか？"
        footer={
          <>
            <Button variant="ghost" onClick={() => setResetOpen(false)}>
              キャンセル
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                resetPrototypeData();
                window.location.reload();
              }}
            >
              リセットする
            </Button>
          </>
        }
      >
        <p className={styles.resetText}>
          この端末で投稿した写真・コメント・いいね・プロフィールの変更が消え、最初のサンプルの状態に戻ります。元に戻せません。
        </p>
      </Dialog>
    </>
  );
}
