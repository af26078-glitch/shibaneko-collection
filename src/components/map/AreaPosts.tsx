import { ChevronDown, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAsync } from '../../hooks/useAsync';
import { api } from '../../lib/api';
import type { CampusArea } from '../../lib/areas';
import { formatDateTime } from '../../lib/format';
import { PhotoImage } from '../photo/PhotoImage';
import { Button } from '../ui/Button';
import styles from './AreaPosts.module.css';

const LIMIT = 6;

interface Props {
  area: CampusArea;
  onClose: () => void;
  onShowAll: () => void;
}

/** マーカーを押したときに地図のすぐ下に出す、そのエリアの新しい投稿（写真・猫の名前・投稿日時） */
export function AreaPosts({ area, onClose, onShowAll }: Props) {
  const { data, error, loading, reload } = useAsync(() => api.listPosts({ area: area.id, limit: LIMIT }), [area.id]);
  const posts = data?.items ?? [];

  return (
    <section className={styles.panel} aria-label={`${area.name}の新しい投稿`}>
      <div className={styles.head}>
        <span className={styles.code}>{area.code}</span>
        <h2 className={styles.name}>{area.name}</h2>
        <button type="button" className={styles.close} onClick={onClose} aria-label="エリアの選択をやめる">
          <X size={18} aria-hidden />
        </button>
      </div>

      {loading ? (
        <ul className={styles.list} aria-label="読み込み中">
          {[0, 1, 2].map((i) => (
            <li key={i} className={`${styles.item} ${styles.skeleton}`} />
          ))}
        </ul>
      ) : error ? (
        <div className={styles.message}>
          <p>{error}</p>
          <Button size="sm" variant="secondary" onClick={() => void reload()}>
            再読み込み
          </Button>
        </div>
      ) : posts.length === 0 ? (
        <p className={styles.message}>このエリアの写真はまだありません</p>
      ) : (
        <>
          <ul className={styles.list}>
            {posts.map((p) => {
              const cat = p.cat?.name ?? '未分類';
              return (
                <li key={p.id} className={styles.item}>
                  <Link to={`/posts/${p.id}`} className={styles.link}>
                    <PhotoImage src={p.imageUrl} width={1} height={1} alt={p.caption || `${cat}の写真`} sampleLabel={p.isSample} />
                    <span className={styles.cat}>{cat}</span>
                    <time className={styles.date} dateTime={p.createdAt}>
                      {formatDateTime(p.createdAt)}
                    </time>
                  </Link>
                </li>
              );
            })}
          </ul>
          <button type="button" className={styles.all} onClick={onShowAll}>
            このエリアの写真をすべて見る
            <ChevronDown size={16} aria-hidden />
          </button>
        </>
      )}
    </section>
  );
}
