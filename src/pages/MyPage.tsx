import { LogIn, RotateCcw } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { ProfileView } from '../components/profile/ProfileView';
import { Button } from '../components/ui/Button';
import { Dialog } from '../components/ui/Dialog';
import { EmptyState } from '../components/ui/EmptyState';
import { resetPrototypeData } from '../lib/api/mock';
import page from './Page.module.css';
import styles from './MyPage.module.css';

export function MyPage() {
  const { user } = useAuth();
  const [resetOpen, setResetOpen] = useState(false);

  if (!user) {
    // Phase 2 でログイン画面への導線を付ける
    return (
      <div className={page.page}>
        <EmptyState icon={LogIn} title="ログインが必要です" description="マイページを見るにはログインしてください。" />
      </div>
    );
  }

  return (
    <>
      <ProfileView profile={user} isMe />

      {/* プロトタイプ専用：この端末に保存したデータを消す（Phase 2 で取り除く） */}
      <div className={`${page.page} ${styles.reset}`}>
        <p className={styles.resetText}>プロトタイプのデータは、この端末の中だけに保存されています。</p>
        <Button variant="secondary" size="sm" icon={<RotateCcw size={15} />} onClick={() => setResetOpen(true)}>
          データをリセット
        </Button>
      </div>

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
