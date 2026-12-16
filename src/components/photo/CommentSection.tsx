import { Flag, MessageCircle, RefreshCw, Send, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { api } from '../../lib/api';
import type { Comment, Post } from '../../lib/api';
import { toMessage } from '../../lib/errors';
import { formatRelativeTime } from '../../lib/format';
import { LIMITS, validateComment } from '../../lib/validation';
import { Avatar } from '../ui/Avatar';
import { Button } from '../ui/Button';
import { Dialog } from '../ui/Dialog';
import { Spinner } from '../ui/Spinner';
import { useToast } from '../ui/Toast';
import { ReportDialog } from './ReportDialog';
import styles from './CommentSection.module.css';

export function CommentSection({ post, onCountChange }: { post: Post; onCountChange: (delta: number) => void }) {
  const { user } = useAuth();
  const toast = useToast();
  const [comments, setComments] = useState<Comment[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [reportId, setReportId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoadError(null);
    try {
      setComments(await api.listComments(post.id));
    } catch (e) {
      setLoadError(toMessage(e, 'コメントを読み込めませんでした。'));
    }
  }, [post.id]);

  useEffect(() => {
    void load();
  }, [load]);

  const submit = async () => {
    const err = validateComment(text);
    if (err) return setFormError(err);
    setSending(true);
    setFormError(null);
    try {
      const c = await api.addComment(post.id, text);
      setComments((prev) => [...(prev ?? []), c]);
      setText('');
      onCountChange(1);
    } catch (e) {
      setFormError(toMessage(e, 'コメントを送信できませんでした。'));
    } finally {
      setSending(false);
    }
  };

  // ブラウザの confirm() は埋め込み表示などで使えないことがあるので、画面内のダイアログで確認する
  const [confirming, setConfirming] = useState<Comment | null>(null);

  const remove = async (c: Comment) => {
    setConfirming(null);
    setDeletingId(c.id);
    try {
      await api.deleteComment(c.id);
      setComments((prev) => prev?.filter((x) => x.id !== c.id) ?? null);
      onCountChange(-1);
      toast('コメントを削除しました');
    } catch (e) {
      toast(toMessage(e, 'コメントを削除できませんでした。'), 'error');
    } finally {
      setDeletingId(null);
    }
  };

  const len = [...text.trim()].length;
  const tooLong = len > LIMITS.commentMax;

  return (
    <section className={styles.section} aria-labelledby="comments-title">
      <h2 id="comments-title" className={styles.title}>
        コメント <span className={styles.count}>{comments?.length ?? post.commentCount}</span>
      </h2>

      {comments === null && !loadError && (
        <div className={styles.center}>
          <Spinner label="コメントを読み込み中…" />
        </div>
      )}

      {loadError && (
        <div className={styles.loadError}>
          <span>{loadError}</span>
          <Button size="sm" variant="secondary" icon={<RefreshCw size={14} />} onClick={load}>
            再読み込み
          </Button>
        </div>
      )}

      {comments?.length === 0 && (
        <div className={styles.empty}>
          <MessageCircle size={18} aria-hidden />
          <span>まだコメントはありません。最初のひとことをどうぞ。</span>
        </div>
      )}

      {comments && comments.length > 0 && (
        <ul className={styles.list}>
          {comments.map((c) => {
            const canDelete = !!user && (c.userId === user.id || post.userId === user.id);
            return (
              <li key={c.id} className={styles.item}>
                <Link to={`/users/${c.author.username}`} aria-label={`@${c.author.username}のプロフィール`}>
                  <Avatar username={c.author.username} url={c.author.avatarUrl} size={32} />
                </Link>
                <div className={styles.body}>
                  <div className={styles.head}>
                    <Link to={`/users/${c.author.username}`} className={styles.name}>
                      {c.author.username}
                    </Link>
                    {c.userId === post.userId && <span className={styles.ownerTag}>投稿者</span>}
                    <time className={styles.time} dateTime={c.createdAt}>
                      {formatRelativeTime(c.createdAt)}
                    </time>
                  </div>
                  {/* React が文字列としてエスケープするので、HTML は実行されない */}
                  <p className={styles.content}>{c.content}</p>
                  <div className={styles.actions}>
                    {canDelete && (
                      <button type="button" className={styles.action} onClick={() => setConfirming(c)} disabled={deletingId === c.id}>
                        <Trash2 size={13} /> 削除
                      </button>
                    )}
                    {user && c.userId !== user.id && (
                      <button type="button" className={styles.action} onClick={() => setReportId(c.id)}>
                        <Flag size={13} /> 通報
                      </button>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {user && (
        <form
          className={styles.form}
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <Avatar username={user.username} url={user.avatarUrl} size={32} />
          <div className={styles.inputWrap}>
            <textarea
              className={[styles.input, (formError || tooLong) && styles.invalid].filter(Boolean).join(' ')}
              placeholder="コメントを書く"
              aria-label="コメント"
              rows={1}
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                if (formError) setFormError(null);
              }}
            />
            <div className={styles.formFoot}>
              <span className={[styles.counter, tooLong && styles.over].filter(Boolean).join(' ')}>
                {len} / {LIMITS.commentMax}
              </span>
              <Button type="submit" size="sm" icon={<Send size={14} />} loading={sending} disabled={len === 0 || tooLong}>
                送信
              </Button>
            </div>
            {formError && (
              <p className={styles.formError} role="alert">
                {formError}
              </p>
            )}
          </div>
        </form>
      )}

      <Dialog
        open={confirming !== null}
        onClose={() => setConfirming(null)}
        title={confirming && confirming.userId !== user?.id ? '投稿者としてコメントを削除' : 'コメントを削除'}
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirming(null)}>
              キャンセル
            </Button>
            <Button variant="danger" icon={<Trash2 size={16} />} onClick={() => confirming && remove(confirming)}>
              削除する
            </Button>
          </>
        }
      >
        <p className={styles.dialogText}>このコメントを削除します。元に戻せません。</p>
      </Dialog>

      <ReportDialog open={reportId !== null} onClose={() => setReportId(null)} targetType="comment" targetId={reportId ?? ''} />
    </section>
  );
}
