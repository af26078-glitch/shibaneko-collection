import { Bookmark } from 'lucide-react';
import { useState } from 'react';
import { api } from '../../lib/api';
import { toMessage } from '../../lib/errors';
import { formatCount } from '../../lib/format';
import likedPaw from '../../assets/icons/pin-today.svg';
import { CatIcon } from '../ui/CatIcon';
import { useToast } from '../ui/Toast';
import styles from './ReactionButtons.module.css';

/** いいね（押した瞬間に表示を切り替え、失敗したら元に戻す） */
export function LikeButton({
  postId,
  liked,
  count,
  onChange,
}: {
  postId: string;
  liked: boolean;
  count: number;
  onChange: (liked: boolean, count: number) => void;
}) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [pop, setPop] = useState(false);

  const toggle = async () => {
    if (busy) return;
    setBusy(true);
    const prev = { liked, count };
    onChange(!liked, count + (liked ? -1 : 1));
    if (!liked) setPop(true);
    try {
      const res = await api.toggleLike(postId);
      onChange(res.liked, res.likeCount);
    } catch (e) {
      onChange(prev.liked, prev.count);
      toast(toMessage(e, 'いいねできませんでした。'), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      className={[styles.button, liked && styles.liked].filter(Boolean).join(' ')}
      aria-pressed={liked}
      aria-label={liked ? 'いいねを取り消す' : 'いいねする'}
      onClick={toggle}
    >
      <span className={[styles.icon, pop && styles.pop].filter(Boolean).join(' ')} onAnimationEnd={() => setPop(false)}>
        {liked ? <img src={likedPaw} alt="" /> : <CatIcon name="pawLike" size={22} />}
      </span>
      <span className={styles.count}>{formatCount(count)}</span>
    </button>
  );
}

/** お気に入り（いいねとは別。自分だけが見られる保存リスト） */
export function FavoriteButton({ postId, favorited, onChange }: { postId: string; favorited: boolean; onChange: (v: boolean) => void }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  const toggle = async () => {
    if (busy) return;
    setBusy(true);
    onChange(!favorited);
    try {
      const res = await api.toggleFavorite(postId);
      onChange(res.favorited);
      toast(res.favorited ? 'お気に入りに保存しました' : 'お気に入りから外しました');
    } catch (e) {
      onChange(favorited);
      toast(toMessage(e, 'お気に入りを変更できませんでした。'), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      className={[styles.button, favorited && styles.saved].filter(Boolean).join(' ')}
      aria-pressed={favorited}
      aria-label="お気に入り"
      title={favorited ? 'お気に入りから外す' : 'お気に入りに保存'}
      onClick={toggle}
    >
      <Bookmark size={22} fill={favorited ? 'currentColor' : 'none'} aria-hidden />
    </button>
  );
}
