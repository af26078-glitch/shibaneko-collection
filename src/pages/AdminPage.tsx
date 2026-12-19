import { Check, Flag, ImagePlus, PawPrint, Pencil, Plus, ShieldAlert, Trash2, X } from 'lucide-react';
import { useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Alert } from '../components/ui/Alert';
import { Button } from '../components/ui/Button';
import { Dialog } from '../components/ui/Dialog';
import { EmptyState } from '../components/ui/EmptyState';
import { Spinner } from '../components/ui/Spinner';
import { TextField } from '../components/ui/TextField';
import { useToast } from '../components/ui/Toast';
import { useAsync } from '../hooks/useAsync';
import { api } from '../lib/api';
import type { AdminReport, Cat, CatInput } from '../lib/api';
import { toMessage } from '../lib/errors';
import { formatDate, formatRelativeTime } from '../lib/format';
import { processImage } from '../lib/image';
import { PageHeader } from '../components/layout/PageHeader';
import page from './Page.module.css';
import styles from './AdminPage.module.css';

/**
 * 管理者メニュー：通報の確認と対応、猫のプロフィールの追加・編集・非表示。
 * この画面を隠しているのは見た目のためだけで、実際の権限は DB（is_admin() と RLS）で確かめている。
 */
export function AdminPage() {
  const admin = useAsync(() => api.isAdmin(), []);
  const [tab, setTab] = useState<'reports' | 'cats'>('reports');

  if (admin.loading) {
    return (
      <div className={page.page}>
        <Spinner label="確認しています…" />
      </div>
    );
  }
  if (!admin.data) {
    return (
      <div className={`${page.page} ${page.narrow}`}>
        <EmptyState icon={ShieldAlert} title="管理者だけが開ける画面です" action={<Link to="/me">マイページへ</Link>} />
      </div>
    );
  }

  return (
    <div className={`${page.page} ${page.narrow}`}>
      <PageHeader title="管理者メニュー" />
      <div className={styles.tabs} role="tablist" aria-label="管理する内容">
        <button type="button" role="tab" aria-selected={tab === 'reports'} className={styles.tab} onClick={() => setTab('reports')}>
          <Flag size={15} aria-hidden />
          通報
        </button>
        <button type="button" role="tab" aria-selected={tab === 'cats'} className={styles.tab} onClick={() => setTab('cats')}>
          <PawPrint size={15} aria-hidden />
          猫のプロフィール
        </button>
      </div>
      {tab === 'reports' ? <ReportsPanel /> : <CatsPanel />}
    </div>
  );
}

// ---------------- 通報 ----------------

const STATUS_LABEL: Record<AdminReport['status'], string> = { open: '未対応', resolved: '対応済み', dismissed: '問題なし' };

function ReportsPanel() {
  const [filter, setFilter] = useState<'open' | 'all'>('open');
  const reports = useAsync(() => api.adminListReports(filter), [filter]);
  const [confirm, setConfirm] = useState<AdminReport | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const toast = useToast();

  const setStatus = async (r: AdminReport, status: 'resolved' | 'dismissed') => {
    setBusy(r.id);
    try {
      await api.adminUpdateReport(r.id, status);
      toast(status === 'resolved' ? '対応済みにしました' : '問題なしにしました');
      reports.reload();
    } catch (e) {
      toast(toMessage(e), 'error');
    } finally {
      setBusy(null);
    }
  };

  // 通報された投稿・コメントを消して、通報を対応済みにする
  const removeTarget = async (r: AdminReport) => {
    setBusy(r.id);
    try {
      if (r.targetType === 'post') await api.deletePost(r.targetId);
      else await api.deleteComment(r.targetId);
      await api.adminUpdateReport(r.id, 'resolved');
      toast(r.targetType === 'post' ? '投稿を削除しました' : 'コメントを削除しました');
      setConfirm(null);
      reports.reload();
    } catch (e) {
      toast(toMessage(e), 'error');
    } finally {
      setBusy(null);
    }
  };

  return (
    <section aria-label="通報">
      <div className={styles.filters} role="radiogroup" aria-label="表示する通報">
        {(
          [
            ['open', '未対応'],
            ['all', 'すべて'],
          ] as const
        ).map(([v, label]) => (
          <button key={v} type="button" role="radio" aria-checked={filter === v} className={styles.filter} onClick={() => setFilter(v)}>
            {label}
          </button>
        ))}
      </div>

      {reports.loading && <Spinner label="読み込み中…" />}
      {reports.error && <Alert tone="error">{reports.error}</Alert>}
      {reports.data && reports.data.length === 0 && (
        <EmptyState compact icon={Check} title={filter === 'open' ? '未対応の通報はありません' : '通報はまだありません'} />
      )}

      <ul className={styles.list}>
        {reports.data?.map((r) => {
          const gone = r.targetType === 'post' ? !r.post : !r.comment;
          return (
            <li key={r.id} className={styles.report}>
              <div className={styles.reportHead}>
                <span className={styles.kind}>{r.targetType === 'post' ? '投稿' : 'コメント'}</span>
                <span className={[styles.status, styles[r.status]].join(' ')}>{STATUS_LABEL[r.status]}</span>
                <span className={styles.meta}>
                  {r.reporter ? `${r.reporter.username}さん` : '退会したユーザー'}・{formatRelativeTime(r.createdAt)}
                </span>
              </div>
              <p className={styles.reason}>理由：{r.reason}</p>

              {gone ? (
                <p className={styles.gone}>{r.targetType === 'post' ? 'この投稿' : 'このコメント'}はすでに削除されています。</p>
              ) : (
                <div className={styles.target}>
                  {r.post && (
                    <Link to={`/posts/${r.post.id}`} className={styles.thumb}>
                      {r.post.imageUrl && <img src={r.post.imageUrl} alt="" loading="lazy" />}
                    </Link>
                  )}
                  <div className={styles.targetText}>
                    {r.comment ? (
                      <>
                        <p className={styles.quote}>「{r.comment.content}」</p>
                        <p className={styles.meta}>{r.comment.author.username}さんのコメント</p>
                      </>
                    ) : (
                      r.post && (
                        <>
                          <p className={styles.quote}>{r.post.caption || '（説明なし）'}</p>
                          <p className={styles.meta}>
                            {r.post.author.username}さんの投稿・{formatDate(r.post.createdAt)}
                          </p>
                        </>
                      )
                    )}
                  </div>
                </div>
              )}

              {r.status === 'open' && (
                <div className={styles.actions}>
                  {!gone && (
                    <Button variant="danger" size="sm" icon={<Trash2 size={15} />} onClick={() => setConfirm(r)} disabled={busy === r.id}>
                      {r.targetType === 'post' ? '投稿を削除' : 'コメントを削除'}
                    </Button>
                  )}
                  <Button variant="secondary" size="sm" icon={<Check size={15} />} onClick={() => void setStatus(r, 'resolved')} loading={busy === r.id}>
                    対応済みにする
                  </Button>
                  <Button variant="ghost" size="sm" icon={<X size={15} />} onClick={() => void setStatus(r, 'dismissed')} disabled={busy === r.id}>
                    問題なし
                  </Button>
                </div>
              )}
            </li>
          );
        })}
      </ul>

      <Dialog
        open={!!confirm}
        onClose={() => setConfirm(null)}
        title={confirm?.targetType === 'post' ? 'この投稿を削除しますか？' : 'このコメントを削除しますか？'}
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirm(null)}>
              やめる
            </Button>
            <Button variant="danger" onClick={() => confirm && void removeTarget(confirm)} loading={!!confirm && busy === confirm.id}>
              削除する
            </Button>
          </>
        }
      >
        <p className={styles.dialogText}>
          削除すると元に戻せません。{confirm?.targetType === 'post' ? '写真・いいね・コメントもすべて消えます。' : ''}この通報は「対応済み」になります。
        </p>
      </Dialog>
    </section>
  );
}

// ---------------- 猫のプロフィール ----------------

function CatsPanel() {
  const cats = useAsync(() => api.adminListCats(), []);
  const [editing, setEditing] = useState<Cat | 'new' | null>(null);

  return (
    <section aria-label="猫のプロフィール">
      <div className={styles.catsHead}>
        <p className={styles.note}>図鑑に出す猫のプロフィールです。確認できた情報だけを書いてください。</p>
        <Button size="sm" icon={<Plus size={15} />} onClick={() => setEditing('new')}>
          猫を追加
        </Button>
      </div>
      {cats.loading && <Spinner label="読み込み中…" />}
      {cats.error && <Alert tone="error">{cats.error}</Alert>}
      <ul className={styles.list}>
        {cats.data?.map((c) => (
          <li key={c.id} className={styles.cat}>
            <span className={styles.catPhoto}>{c.mainImageUrl ? <img src={c.mainImageUrl} alt="" /> : <PawPrint size={22} aria-hidden />}</span>
            <div className={styles.catText}>
              <p className={styles.catName}>
                {c.name}
                {!c.isActive && <span className={styles.hidden}>非表示</span>}
              </p>
              <p className={styles.meta}>{c.features ? c.features.slice(0, 40) : 'まだ情報がありません'}</p>
            </div>
            <Button variant="secondary" size="sm" icon={<Pencil size={15} />} onClick={() => setEditing(c)}>
              編集
            </Button>
          </li>
        ))}
      </ul>
      {editing && (
        <CatEditor
          cat={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            cats.reload();
          }}
        />
      )}
    </section>
  );
}

function CatEditor({ cat, onClose, onSaved }: { cat: Cat | null; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState<Omit<CatInput, 'image'>>({
    name: cat?.name ?? '',
    description: cat?.description ?? '',
    features: cat?.features ?? '',
    personality: cat?.personality ?? '',
    firstRecordedOn: cat?.firstRecordedOn ?? '',
    isActive: cat?.isActive ?? true,
  });
  const [image, setImage] = useState<{ blob: Blob; url: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const toast = useToast();
  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }));

  const pick = async (file: File | undefined) => {
    if (!file) return;
    try {
      // 投稿と同じように描き直して、位置情報を消し、大きさをそろえる
      const p = await processImage(file);
      setImage({ blob: p.blob, url: URL.createObjectURL(p.blob) });
    } catch (e) {
      setError(toMessage(e));
    }
  };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api.adminSaveCat(cat?.id ?? null, { ...form, image: image?.blob ?? null });
      toast(cat ? '保存しました' : '猫を追加しました');
      onSaved();
    } catch (err) {
      setError(toMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const photo = image?.url ?? cat?.mainImageUrl ?? null;

  return (
    <Dialog
      open
      onClose={onClose}
      title={cat ? `${cat.name}を編集` : '猫を追加'}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            やめる
          </Button>
          <Button type="submit" form="cat-editor" loading={busy}>
            保存する
          </Button>
        </>
      }
    >
      <form id="cat-editor" className={styles.form} onSubmit={save} noValidate>
        {error && <Alert tone="error">{error}</Alert>}
        <div className={styles.photoRow}>
          <span className={styles.catPhoto}>{photo ? <img src={photo} alt="" /> : <PawPrint size={22} aria-hidden />}</span>
          <Button type="button" variant="secondary" size="sm" icon={<ImagePlus size={15} />} onClick={() => fileRef.current?.click()}>
            {photo ? '写真を変える' : '写真を選ぶ'}
          </Button>
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => void pick(e.target.files?.[0])} />
        </div>
        <TextField label="名前" value={form.name} onChange={(e) => set('name', e.target.value)} maxCount={30} required />
        <TextField label="見た目の特徴" multiline rows={2} value={form.features ?? ''} onChange={(e) => set('features', e.target.value)} maxCount={500} optional />
        <TextField label="性格" multiline rows={2} value={form.personality ?? ''} onChange={(e) => set('personality', e.target.value)} maxCount={500} optional hint="確認できていることだけを書いてください" />
        <TextField label="紹介文" multiline rows={3} value={form.description ?? ''} onChange={(e) => set('description', e.target.value)} maxCount={1000} optional />
        <TextField label="初めて記録された日" type="date" value={form.firstRecordedOn ?? ''} onChange={(e) => set('firstRecordedOn', e.target.value)} optional />
        <label className={styles.check}>
          <input type="checkbox" checked={form.isActive} onChange={(e) => set('isActive', e.target.checked)} />
          図鑑に表示する（外すと非表示になり、管理者だけが見られます）
        </label>
      </form>
    </Dialog>
  );
}
