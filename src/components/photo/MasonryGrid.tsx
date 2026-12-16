import { useMemo } from 'react';
import type { Post } from '../../lib/api';
import { useColumnCount } from '../../hooks/useColumnCount';
import { aspectRatio, distributeToColumns } from '../../lib/masonry';
import { PhotoCard } from './PhotoCard';
import styles from './MasonryGrid.module.css';

/** カード下部の文字部分のおおよその高さ（列幅に対する比率） */
const TEXT_AREA = 0.3;

export function MasonryGrid({ posts, showDates }: { posts: Post[]; showDates?: boolean }) {
  const columnCount = useColumnCount();
  const columns = useMemo(
    () => distributeToColumns(posts, columnCount, (p) => aspectRatio(p.imageWidth, p.imageHeight) + TEXT_AREA + (showDates ? 0.08 : 0)),
    [posts, columnCount, showDates],
  );
  return (
    <div className={styles.grid} style={{ gridTemplateColumns: `repeat(${columnCount}, minmax(0, 1fr))` }}>
      {columns.map((col, i) => (
        <div key={i} className={styles.column}>
          {col.map((p) => (
            <PhotoCard key={p.id} post={p} showDates={showDates} />
          ))}
        </div>
      ))}
    </div>
  );
}

export function MasonrySkeleton({ count = 8 }: { count?: number }) {
  const columnCount = useColumnCount();
  const ratios = [1.33, 0.75, 1, 1.25, 1.4, 0.8, 1.2, 1];
  const items = Array.from({ length: count }, (_, i) => ratios[i % ratios.length]);
  const columns = distributeToColumns(items, columnCount, (r) => r + TEXT_AREA);
  return (
    <div className={styles.grid} style={{ gridTemplateColumns: `repeat(${columnCount}, minmax(0, 1fr))` }} aria-hidden>
      {columns.map((col, i) => (
        <div key={i} className={styles.column}>
          {col.map((r, j) => (
            <div key={j}>
              <div className={styles.skeleton} style={{ paddingTop: `${r * 100}%` }} />
              <div className={`${styles.skeleton} ${styles.line}`} />
              <div className={`${styles.skeleton} ${styles.line} ${styles.short}`} />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
