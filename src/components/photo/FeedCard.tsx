import { MessageCircle } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { Post } from '../../lib/api';
import { Avatar } from '../ui/Avatar';
import { CatTag } from './CatTag';
import { PhotoDates } from './PhotoDates';
import { PhotoImage } from './PhotoImage';
import { FavoriteButton, LikeButton } from './ReactionButtons';
import styles from './FeedCard.module.css';

/**
 * 写真を大きく見せるカード（Figma の「投稿写真」画面を参考にした1列表示）。
 * 投稿者 → 写真 → いいね・お気に入り → キャプション → 撮影日・投稿日 の順に並べる。
 */
export function FeedCard({ post: initial }: { post: Post }) {
  const [post, setPost] = useState(initial);
  const who = post.cat ? `${post.cat.name}の写真` : '未分類の写真';

  return (
    <article className={styles.card}>
      <header className={styles.head}>
        <Link to={`/users/${post.author.username}`} className={styles.author}>
          <Avatar username={post.author.username} url={post.author.avatarUrl} size={40} />
          <span className={styles.name}>{post.author.username}</span>
        </Link>
        <span className={styles.tags}>
          {post.isSample && <span className={styles.sample}>サンプル</span>}
          <CatTag cat={post.cat} link size="md" />
        </span>
      </header>

      <Link to={`/posts/${post.id}`} className={styles.photo} aria-label={`${who}の詳細を見る`}>
        <PhotoImage src={post.imageUrl} width={post.imageWidth} height={post.imageHeight} alt={post.caption || who} sampleLabel={post.isSample} />
      </Link>

      <div className={styles.actions}>
        <LikeButton
          postId={post.id}
          liked={post.likedByMe}
          count={post.likeCount}
          onChange={(likedByMe, likeCount) => setPost((p) => ({ ...p, likedByMe, likeCount }))}
        />
        <FavoriteButton postId={post.id} favorited={post.favoritedByMe} onChange={(favoritedByMe) => setPost((p) => ({ ...p, favoritedByMe }))} />
        <Link to={`/posts/${post.id}`} className={styles.comments} aria-label={`コメント${post.commentCount}件を見る`}>
          <MessageCircle size={18} aria-hidden />
          {post.commentCount}
        </Link>
      </div>

      {post.caption && <p className={styles.caption}>{post.caption}</p>}
      <PhotoDates takenOn={post.takenOn} createdAt={post.createdAt} />
    </article>
  );
}

export function FeedList({ posts }: { posts: Post[] }) {
  return (
    <div className={styles.list}>
      {posts.map((p) => (
        <FeedCard key={p.id} post={p} />
      ))}
    </div>
  );
}
