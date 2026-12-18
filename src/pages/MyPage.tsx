import { LogIn, LogOut, RotateCcw, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { ProfileView } from '../components/profile/ProfileView';
import { Button } from '../components/ui/Button';
import { Dialog } from '../components/ui/Dialog';
import { EmptyState } from '../components/ui/EmptyState';
import { api, usingSupabase } from '../lib/api';
import { useAsync } from '../hooks/useAsync';
import { LinkButton } from '../components/ui/Button';
import { resetPrototypeData } from '../lib/api/mock';
import { toMessage } from '../lib/errors';
import { useToast } from '../components/ui/Toast';
import page from './Page.module.css';
import styles from './MyPage.module.css';

export function MyPage() {
  const { user, signOut } = useAuth();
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
      <ProfileView profile={user} isMe />

      {usingSupabase ? (
        <div className={`${page.page} ${styles.reset}`}>
          {admin.data && (
            <LinkButton to="/admin" variant="secondary" size="sm" icon={<ShieldCheck size={15} />}>
              管理者メニュー
            </LinkButton>
          )}
          <Button
            variant="secondary"
            size="sm"
            icon={<LogOut size={15} />}
            loading={signingOut}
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
            ログアウト
          </Button>
        </div>
      ) : (
        /* プロトタイプ専用：この端末に保存したデータを消す */
        <div className={`${page.page} ${styles.reset}`}>
          <p className={styles.resetText}>プロトタイプのデータは、この端末の中だけに保存されています。</p>
          <Button variant="secondary" size="sm" icon={<RotateCcw size={15} />} onClick={() => setResetOpen(true)}>
            データをリセット
          </Button>
        </div>
      )}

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
