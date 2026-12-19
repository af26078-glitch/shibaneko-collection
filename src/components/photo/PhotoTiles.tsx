import { Link } from 'react-router-dom';
import type { Post } from '../../lib/api';
import { PhotoImage } from './PhotoImage';
import styles from './PhotoTiles.module.css';

/** 正方形の写真を3列に並べる（Figma の「プロフィール」画面） */
export function PhotoTiles({ posts }: { posts: Post[] }) {
  return (
    <ul className={styles.grid}>
      {posts.map((p) => (
        <li key={p.id}>
          <Link to={`/posts/${p.id}`}>
            <PhotoImage
              src={p.imageUrl}
              width={1}
              height={1}
              alt={`${p.isSample ? 'サンプル：' : ''}${p.caption || `${p.cat?.name ?? '未分類'}の写真`}`}
              sampleLabel={p.isSample}
              rounded={false}
            />
          </Link>
        </li>
      ))}
    </ul>
  );
}
