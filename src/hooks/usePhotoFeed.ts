import { useCallback, useEffect, useRef, useState } from 'react';
import { api, PAGE_SIZE } from '../lib/api';
import type { ListPostsParams, Post } from '../lib/api';
import { toMessage } from '../lib/errors';

type Filters = Omit<ListPostsParams, 'cursor' | 'limit'>;

/**
 * 写真一覧を 20 件ずつ読み込む。条件が変わったら最初から読み直し、古いリクエストの結果は捨てる。
 */
export function usePhotoFeed({ cat = null, sort = 'new', userId, likedBy, favoritedBy, area, createdBefore }: Filters) {
  const [posts, setPosts] = useState<Post[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);
  const busy = useRef(false);

  const load = useCallback(
    async (from: string | null) => {
      const id = ++requestId.current;
      busy.current = true;
      setLoading(true);
      setError(null);
      try {
        const page = await api.listPosts({ cat, sort, userId, likedBy, favoritedBy, area, createdBefore, cursor: from, limit: PAGE_SIZE });
        if (id !== requestId.current) return;
        setPosts((prev) => (from ? [...prev, ...page.items] : page.items));
        setCursor(page.nextCursor);
        setHasMore(page.nextCursor !== null);
      } catch (e) {
        if (id === requestId.current) setError(toMessage(e, '写真を読み込めませんでした。'));
      } finally {
        if (id === requestId.current) {
          busy.current = false;
          setLoading(false);
          setInitialLoading(false);
        }
      }
    },
    [cat, sort, userId, likedBy, favoritedBy, area, createdBefore],
  );

  useEffect(() => {
    setPosts([]);
    setCursor(null);
    setHasMore(true);
    setInitialLoading(true);
    void load(null);
  }, [load]);

  const loadMore = useCallback(() => {
    if (busy.current || !hasMore || error) return;
    void load(cursor);
  }, [load, cursor, hasMore, error]);

  const retry = useCallback(() => void load(posts.length > 0 ? cursor : null), [load, cursor, posts.length]);

  return { posts, loading, initialLoading, error, hasMore, loadMore, retry };
}
