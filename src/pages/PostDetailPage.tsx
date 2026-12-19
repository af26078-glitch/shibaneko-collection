import { ArrowLeft, Flag, ImageOff, Map as MapIcon, RefreshCw, Trash2 } from 'lucide-react';
import { findArea } from '../lib/areas';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { CatTag } from '../components/photo/CatTag';
import { CommentSection } from '../components/photo/CommentSection';
import { PhotoDates } from '../components/photo/PhotoDates';
import { PhotoImage } from '../components/photo/PhotoImage';
import { FavoriteButton, LikeButton } from '../components/photo/ReactionButtons';
import { ReportDialog } from '../components/photo/ReportDialog';
import { Avatar } from '../components/ui/Avatar';
import { Button, LinkButton } from '../components/ui/Button';
import { Dialog } from '../components/ui/Dialog';
import { EmptyState } from '../components/ui/EmptyState';
import { Spinner } from '../components/ui/Spinner';
import { useToast } from '../components/ui/Toast';
import { useAsync } from '../hooks/useAsync';
import { api } from '../lib/api';
import { toMessage } from '../lib/errors';
import { CatIcon } from '../components/ui/CatIcon';
import page from './Page.module.css';
import styles from './PostDetailPage.module.css';

export function PostDetailPage() {
  const { id = '' } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const { data: post, error, loading, reload, setData: setPost } = useAsync(() => api.getPost(id), [id]);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  if (loading) {
    return (
      <div className={page.center}>
        <Spinner label="読み込み中…" />
      </div>
    );
  }
  if (error) {
    return (
      <div className={page.page}>
        <EmptyState
          icon={RefreshCw}
          tone="error"
          title="写真を読み込めませんでした"
          description={error}
          action={<Button variant="secondary" onClick={reload}>もう一度読み込む</Button>}
        />
      </div>
    );
  }
  if (!post) {
    return (
      <div className={page.page}>
        <EmptyState icon={ImageOff} title="写真が見つかりません" description="削除されたか、URLが間違っている可能性があります。" action={<LinkButton to="/album">アルバムへ</LinkButton>} />
      </div>
    );
  }

  const isOwner = user?.id === post.userId;
  const area = findArea(post.areaId);

  const remove = async () => {
    setDeleting(true);
    try {
      await api.deletePost(post.id);
      toast('写真を削除しました');
      navigate('/me', { replace: true });
    } catch (e) {
      toast(toMessage(e, '削除できませんでした。'), 'error');
      setDeleting(false);
      setDeleteOpen(false);
    }
  };

  return (
    <div className={page.page}>
      <div className={page.backRow}>
        <button type="button" className={page.back} onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/album'))}>
          <ArrowLeft size={16} /> 戻る
        </button>
      </div>

      <article className={styles.layout}>
        <div className={styles.media}>
          <PhotoImage
            src={post.imageUrl}
            width={post.imageWidth}
            height={post.imageHeight}
            alt={post.caption || (post.cat ? `${post.cat.name}の写真` : '未分類の写真')}
            lazy={false}
            exactRatio
            maxHeight="(100dvh - 180px)"
            sampleLabel={post.isSample}
          />
          {post.isSample && <span className={styles.sample}>サンプル投稿</span>}
        </div>

        <div className={styles.info}>
          <div className={styles.topRow}>
            <Link to={`/users/${post.author.username}`} className={styles.author}>
              <Avatar username={post.author.username} url={post.author.avatarUrl} size={40} />
              <span className={styles.authorName}>{post.author.username}</span>
            </Link>
            <CatTag cat={post.cat} link size="md" />
          </div>

          {post.caption && <p className={styles.caption}>{post.caption}</p>}
          <PhotoDates takenOn={post.takenOn} createdAt={post.createdAt} layout="stack" />
          {area && (
            <Link to={`/?area=${area.id}`} className={styles.area}>
              <MapIcon size={14} aria-hidden />
              エリア{area.code}・{area.name}
            </Link>
          )}

          <div className={styles.actions}>
            <LikeButton
              postId={post.id}
              liked={post.likedByMe}
              count={post.likeCount}
              onChange={(likedByMe, likeCount) => setPost((p) => (p ? { ...p, likedByMe, likeCount } : p))}
            />
            <span className={styles.commentStat} aria-label={`コメント${post.commentCount}件`}>
              <CatIcon name="chatEars" size={22} /> {post.commentCount}
            </span>
            <span className={styles.spacer} />
            <FavoriteButton
              postId={post.id}
              favorited={post.favoritedByMe}
              onChange={(favoritedByMe) => setPost((p) => (p ? { ...p, favoritedByMe } : p))}
            />
            {isOwner ? (
              <Button variant="ghost" size="sm" icon={<Trash2 size={15} />} onClick={() => setDeleteOpen(true)}>
                削除
              </Button>
            ) : (
              user && (
                <Button variant="ghost" size="sm" icon={<Flag size={15} />} onClick={() => setReportOpen(true)}>
                  通報
                </Button>
              )
            )}
          </div>

          <div className={styles.divider} />

          <CommentSection post={post} onCountChange={(d) => setPost((p) => (p ? { ...p, commentCount: p.commentCount + d } : p))} />
        </div>
      </article>

      <Dialog
        open={deleteOpen}
        onClose={() => !deleting && setDeleteOpen(false)}
        title="この写真を削除しますか？"
        footer={
          <>
            <Button variant="ghost" onClick={() => setDeleteOpen(false)} disabled={deleting}>
              キャンセル
            </Button>
            <Button variant="danger" icon={<Trash2 size={16} />} onClick={remove} loading={deleting}>
              削除する
            </Button>
          </>
        }
      >
        <p className={styles.dialogText}>写真・いいね・コメントもすべて削除され、元に戻せません。</p>
      </Dialog>

      <ReportDialog open={reportOpen} onClose={() => setReportOpen(false)} targetType="post" targetId={post.id} />
    </div>
  );
}
