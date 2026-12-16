import { Bookmark, Heart, MessageCircle } from 'lucide-react';
import { memo } from 'react';
import { Link } from 'react-router-dom';
import type { Post } from '../../lib/api';
import { formatCount } from '../../lib/format';
import { Avatar } from '../ui/Avatar';
import { CatTag } from './CatTag';
import { PhotoDates } from './PhotoDates';
import { PhotoImage } from './PhotoImage';
import styles from './PhotoCard.module.css';

interface Props {
  post: Post;
  /** 撮影日・投稿日を表示する（過去の写真・人気の写真の紹介欄で使う） */
  showDates?: boolean;
}

export const PhotoCard = memo(function PhotoCard({ post, showDates }: Props) {
  const who = post.cat ? `${post.cat.name}の写真` : '未分類の写真';
  return (
    <article className={styles.card}>
      <Link to={`/posts/${post.id}`} className={styles.link} aria-label={`${who}（投稿：@${post.author.username}）を見る`}>
        <div className={styles.media}>
          <PhotoImage
            src={post.imageUrl}
            width={post.imageWidth}
            height={post.imageHeight}
            alt={post.caption || who}
            sampleLabel={post.isSample}
          />
          <div className={styles.overlay}>
            <CatTag cat={post.cat} />
            {post.isSample && <span className={styles.sample}>サンプル</span>}
          </div>
          {post.favoritedByMe && (
            <span className={styles.saved} aria-label="お気に入りに保存済み">
              <Bookmark size={13} fill="currentColor" aria-hidden />
            </span>
          )}
        </div>
        <div className={styles.body}>
          {post.caption && <p className={styles.caption}>{post.caption}</p>}
          {showDates && (
            <div className={styles.dates}>
              <PhotoDates takenOn={post.takenOn} createdAt={post.createdAt} />
            </div>
          )}
          <div className={styles.meta}>
            <span className={styles.author}>
              <Avatar username={post.author.username} url={post.author.avatarUrl} size={20} />
              <span className={styles.name}>{post.author.username}</span>
            </span>
            <span className={styles.stats}>
              <span className={styles.stat} aria-label={`コメント${post.commentCount}件`}>
                <MessageCircle size={13} aria-hidden />
                {formatCount(post.commentCount)}
              </span>
              <span
                className={[styles.stat, post.likedByMe && styles.liked].filter(Boolean).join(' ')}
                aria-label={`いいね${post.likeCount}件`}
              >
                <Heart size={13} fill={post.likedByMe ? 'currentColor' : 'none'} aria-hidden />
                {formatCount(post.likeCount)}
              </span>
            </span>
          </div>
        </div>
      </Link>
    </article>
  );
});
