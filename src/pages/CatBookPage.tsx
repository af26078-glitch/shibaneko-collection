import { BookOpen, RefreshCw } from 'lucide-react';
import { CatCard } from '../components/cat/CatCard';
import { SafetyNotes } from '../components/SafetyNotes';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { useAsync } from '../hooks/useAsync';
import { api } from '../lib/api';
import { PageHeader } from '../components/layout/PageHeader';
import page from './Page.module.css';
import styles from './CatBookPage.module.css';

export function CatBookPage() {
  // 猫の一覧と、猫ごとの写真の枚数
  const { data, error, loading, reload } = useAsync(async () => {
    const cats = await api.listCats();
    const counts = await Promise.all(cats.map((c) => api.listPosts({ cat: c.id, limit: 1000 }).then((p) => p.items.length)));
    return cats.map((cat, i) => ({ cat, count: counts[i] }));
  }, []);

  return (
    <div className={page.page}>
      <PageHeader title="芝猫図鑑" />
      <p className={page.lead}>大宮キャンパスで記録されている猫たちです。プロフィールは確認できた情報だけを載せています。</p>

      <div className={styles.body}>
        {loading ? (
          <div className={styles.grid}>
            <div className={styles.skeleton} />
          </div>
        ) : error ? (
          <EmptyState
            icon={RefreshCw}
            tone="error"
            title="図鑑を読み込めませんでした"
            description={error}
            action={<Button variant="secondary" onClick={reload}>もう一度読み込む</Button>}
          />
        ) : data && data.length > 0 ? (
          <div className={styles.grid}>
            {data.map(({ cat, count }) => (
              <CatCard key={cat.id} cat={cat} photoCount={count} />
            ))}
          </div>
        ) : (
          <EmptyState icon={BookOpen} title="まだ猫が登録されていません" description="猫のプロフィールは管理者が追加します。" />
        )}

        <p className={styles.note}>新しい猫のプロフィールは、管理者が確認してから追加します。</p>
        <SafetyNotes compact />
      </div>
    </div>
  );
}
