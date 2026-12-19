import { RefreshCw, WifiOff } from 'lucide-react';
import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { usePhotoFeed } from '../../hooks/usePhotoFeed';
import type { ListPostsParams } from '../../lib/api';
import { Button } from '../ui/Button';
import { EmptyState } from '../ui/EmptyState';
import { Spinner } from '../ui/Spinner';
import { FeedList } from './FeedCard';
import { MasonryGrid, MasonrySkeleton } from './MasonryGrid';
import { PhotoTiles } from './PhotoTiles';
import styles from './PhotoFeed.module.css';

interface Props extends Omit<ListPostsParams, 'cursor' | 'limit'> {
  /** 0件のときに表示する内容 */
  empty: ReactNode;
  showDates?: boolean;
  /** masonry：タイル状（初期値） / cards：写真を大きく見せる1列のカード / tiles：正方形を3列（プロフィール） */
  layout?: 'masonry' | 'cards' | 'tiles';
}

/** 写真一覧（読み込み中・0件・エラー・無限スクロールを含む） */
export function PhotoFeed({ empty, showDates, layout = 'masonry', ...filters }: Props) {
  const { posts, loading, initialLoading, error, hasMore, loadMore, retry } = usePhotoFeed(filters);
  const sentinel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = sentinel.current;
    if (!el) return;
    const io = new IntersectionObserver((entries) => entries[0]?.isIntersecting && loadMore(), { rootMargin: '600px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, [loadMore]);

  if (initialLoading) return <MasonrySkeleton />;

  if (error && posts.length === 0) {
    return (
      <EmptyState
        icon={WifiOff}
        tone="error"
        title="写真を読み込めませんでした"
        description={error}
        action={
          <Button variant="secondary" icon={<RefreshCw size={16} />} onClick={retry}>
            もう一度読み込む
          </Button>
        }
      />
    );
  }

  if (posts.length === 0) return <>{empty}</>;

  return (
    <>
      {layout === 'cards' ? <FeedList posts={posts} /> : layout === 'tiles' ? <PhotoTiles posts={posts} /> : <MasonryGrid posts={posts} showDates={showDates} />}
      <div ref={sentinel} className={styles.footer}>
        {loading && <Spinner label="読み込み中…" />}
        {error && (
          <div className={styles.error}>
            <span>{error}</span>
            <Button size="sm" variant="secondary" onClick={retry}>
              再読み込み
            </Button>
          </div>
        )}
        {!hasMore && !loading && !error && <span className={styles.end}>すべての写真を表示しました</span>}
      </div>
    </>
  );
}
