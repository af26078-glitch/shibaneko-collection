import { Camera, Cat, CircleHelp, Clock, Flame, LayoutGrid, Rows3 } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { PhotoFeed } from '../components/photo/PhotoFeed';
import { LinkButton } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { useAsync } from '../hooks/useAsync';
import { api } from '../lib/api';
import type { CatFilter, PostSort } from '../lib/api';
import { PageHeader } from '../components/layout/PageHeader';
import page from './Page.module.css';
import styles from './AlbumPage.module.css';

export function AlbumPage() {
  const [params, setParams] = useSearchParams();
  const cats = useAsync(() => api.listCats(), []);
  const sort: PostSort = params.get('sort') === 'popular' ? 'popular' : 'new';
  const view: 'masonry' | 'cards' = params.get('view') === 'cards' ? 'cards' : 'masonry';
  const rawCat = params.get('cat');
  const cat: CatFilter = rawCat === 'uncategorized' ? 'uncategorized' : rawCat && cats.data?.some((c) => c.id === rawCat) ? rawCat : null;

  const update = (key: 'cat' | 'sort' | 'view', value: string | null) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };

  const tabs = [
    { value: null, label: 'すべて', icon: LayoutGrid },
    ...(cats.data ?? []).map((c) => ({ value: c.id, label: c.name, icon: Cat })),
    { value: 'uncategorized', label: '未分類', icon: CircleHelp },
  ];

  const catName = cat === 'uncategorized' ? '未分類' : cats.data?.find((c) => c.id === cat)?.name;

  return (
    <div className={page.page}>
      <PageHeader title="芝猫アルバム" />
      <p className={page.lead}>みんなが投稿した写真。どの猫かわからない写真は「未分類」にまとめています。</p>

      <div className={styles.toolbar}>
        <div className={styles.tabs} role="radiogroup" aria-label="猫で絞り込む">
          {tabs.map(({ value, label, icon: Icon }) => (
            <button
              key={value ?? 'all'}
              type="button"
              role="radio"
              aria-checked={cat === value}
              className={styles.tab}
              onClick={() => update('cat', value)}
            >
              <Icon size={15} aria-hidden />
              {label}
            </button>
          ))}
        </div>
        <div className={styles.sort} role="radiogroup" aria-label="並び順">
          <button type="button" role="radio" aria-checked={sort === 'new'} className={styles.sortButton} onClick={() => update('sort', null)}>
            <Clock size={14} aria-hidden /> 新着順
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={sort === 'popular'}
            className={styles.sortButton}
            onClick={() => update('sort', 'popular')}
          >
            <Flame size={14} aria-hidden /> 人気順
          </button>
        </div>
        <div className={styles.sort} role="radiogroup" aria-label="表示のしかた">
          <button
            type="button"
            role="radio"
            aria-checked={view === 'masonry'}
            aria-label="タイルで表示"
            title="タイルで表示"
            className={styles.sortButton}
            onClick={() => update('view', null)}
          >
            <LayoutGrid size={15} aria-hidden />
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={view === 'cards'}
            aria-label="大きなカードで表示"
            title="大きなカードで表示"
            className={styles.sortButton}
            onClick={() => update('view', 'cards')}
          >
            <Rows3 size={15} aria-hidden />
          </button>
        </div>
      </div>

      {!cats.loading && (
        <PhotoFeed
          key={`${cat}-${sort}`}
          cat={cat}
          sort={sort}
          layout={view}
          showDates={sort === 'popular'}
          empty={
            <EmptyState
              icon={Camera}
              title={catName ? `${catName}の写真はまだありません` : 'まだ写真がありません'}
              description="最初の1枚を投稿してみませんか。"
              action={<LinkButton to="/post">写真を投稿</LinkButton>}
            />
          }
        />
      )}
    </div>
  );
}
