import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { Cat } from '../../lib/api';
import { PhotoImage } from '../photo/PhotoImage';
import styles from './CatCard.module.css';

/** 図鑑の一覧で使う猫のカード */
export function CatCard({ cat, photoCount }: { cat: Cat; photoCount?: number }) {
  return (
    <Link to={`/cats/${cat.id}`} className={styles.card}>
      <PhotoImage src={cat.mainImageUrl} width={4} height={5} alt={`${cat.name}のメイン写真`} rounded={false} />
      <div className={styles.body}>
        <div>
          <p className={styles.name}>{cat.name}</p>
          <p className={styles.meta}>
            {[photoCount !== undefined && `みんなの写真 ${photoCount}枚`, !cat.mainImageUrl && 'メイン写真はまだありません']
              .filter(Boolean)
              .join('・')}
          </p>
        </div>
        <ChevronRight size={20} className={styles.chevron} aria-hidden />
      </div>
    </Link>
  );
}
