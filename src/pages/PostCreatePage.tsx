import { ArrowLeft, Camera, Cat, Check, ChevronRight, CircleHelp, RefreshCw, Send } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { CatTag } from '../components/photo/CatTag';
import { PhotoDates } from '../components/photo/PhotoDates';
import { PhotoImage } from '../components/photo/PhotoImage';
import { SafetyNotes } from '../components/SafetyNotes';
import { Alert } from '../components/ui/Alert';
import { Avatar } from '../components/ui/Avatar';
import { Button } from '../components/ui/Button';
import { Spinner } from '../components/ui/Spinner';
import { TextField } from '../components/ui/TextField';
import { useToast } from '../components/ui/Toast';
import { useAsync } from '../hooks/useAsync';
import { api } from '../lib/api';
import { CAMPUS_AREAS, findArea } from '../lib/areas';
import { toMessage } from '../lib/errors';
import { todayISODate } from '../lib/format';
import { processImage } from '../lib/image';
import type { ProcessedImage } from '../lib/image';
import { ACCEPTED_IMAGE_TYPES, LIMITS, validateCaption, validateImageFile, validateTakenOn } from '../lib/validation';
import page from './Page.module.css';
import styles from './PostCreatePage.module.css';

type Errors = { image?: string; caption?: string | null; takenOn?: string | null; submit?: string };

export function PostCreatePage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [params] = useSearchParams();
  const cats = useAsync(() => api.listCats(), []);
  const inputRef = useRef<HTMLInputElement>(null);

  const [image, setImage] = useState<(ProcessedImage & { url: string }) | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [catId, setCatId] = useState<string | null>(params.get('cat'));
  const [takenOn, setTakenOn] = useState('');
  const [areaId, setAreaId] = useState<string | null>(null);
  const [caption, setCaption] = useState('');
  // Figma のデザイン案にあわせて「写真を選ぶ → 次へ → 詳しく書く → 確認」の3段階にする
  const [step, setStep] = useState<'pick' | 'details' | 'confirm'>('pick');
  const [submitting, setSubmitting] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [errors, setErrors] = useState<Errors>({});

  // URL の ?cat= が図鑑にない猫なら「未分類」に戻す
  useEffect(() => {
    if (cats.data && catId && !cats.data.some((c) => c.id === catId)) setCatId(null);
  }, [cats.data, catId]);

  useEffect(
    () => () => {
      if (image) URL.revokeObjectURL(image.url);
    },
    [image],
  );

  const pick = async (file: File | undefined) => {
    if (!file) return;
    const err = validateImageFile(file);
    if (err) return setErrors((e) => ({ ...e, image: err }));
    setPreparing(true);
    try {
      // canvas で描き直して位置情報などを消し、長辺を約2000pxに縮める
      const processed = await processImage(file);
      setImage({ ...processed, url: URL.createObjectURL(processed.blob) });
      setErrors((e) => ({ ...e, image: undefined }));
    } catch {
      setErrors((e) => ({ ...e, image: '画像を読み込めませんでした。別の画像を選んでください。' }));
    } finally {
      setPreparing(false);
    }
  };

  const selectedCat = catId ? (cats.data?.find((c) => c.id === catId) ?? null) : null;
  const selectedArea = findArea(areaId);

  const details = (
    <DetailsFields
      cats={cats.data ?? []}
      catId={catId}
      setCatId={setCatId}
      takenOn={takenOn}
      setTakenOn={setTakenOn}
      areaId={areaId}
      setAreaId={setAreaId}
      caption={caption}
      setCaption={setCaption}
      errors={errors}
    />
  );

  const toDetails = () => {
    if (!image) return setErrors((e) => ({ ...e, image: '写真を選んでください。' }));
    setStep('details');
    window.scrollTo({ top: 0 });
  };

  const toConfirm = () => {
    const next: Errors = {
      image: image ? undefined : '写真を選んでください。',
      caption: validateCaption(caption),
      takenOn: validateTakenOn(takenOn),
    };
    setErrors(next);
    if (!next.image && !next.caption && !next.takenOn) {
      setStep('confirm');
      window.scrollTo({ top: 0 });
    }
  };

  const submit = async () => {
    if (!image) return;
    setSubmitting(true);
    setErrors({});
    try {
      const post = await api.createPost({
        image: image.blob,
        width: image.width,
        height: image.height,
        catId,
        caption,
        takenOn: takenOn || null,
        areaId,
      });
      toast('投稿しました！アルバムとHOMEに追加されました');
      navigate(`/posts/${post.id}`, { replace: true });
    } catch (e) {
      setErrors({ submit: toMessage(e, '投稿できませんでした。通信環境を確認して、もう一度お試しください。') });
      setSubmitting(false);
    }
  };

  /* ---------- 確認画面 ---------- */
  if (step === 'confirm' && image && user) {
    return (
      <div className={`${page.page} ${page.narrow}`}>
        <div className={page.backRow}>
          <button type="button" className={page.back} onClick={() => setStep('details')} disabled={submitting}>
            <ArrowLeft size={16} /> 編集に戻る
          </button>
        </div>
        <p className={page.eyebrow}>CHECK</p>
        <h1 className={page.title}>投稿内容の確認</h1>
        <p className={page.lead}>この内容で公開します。よければ「投稿する」を押してください。</p>

        <div className={`${page.card} ${styles.confirm}`}>
          <PhotoImage src={image.url} width={image.width} height={image.height} alt="投稿する写真" lazy={false} exactRatio maxHeight="60dvh" />
          <div className={styles.confirmMeta}>
            <span className={styles.author}>
              <Avatar username={user.username} url={user.avatarUrl} size={28} />@{user.username}
            </span>
            <CatTag cat={selectedCat ? { id: selectedCat.id, name: selectedCat.name } : null} size="md" />
          </div>
          {caption.trim() ? <p className={styles.caption}>{caption.trim()}</p> : <p className={styles.muted}>キャプションなし</p>}
          <PhotoDates takenOn={takenOn || null} createdAt={new Date().toISOString()} />
          <p className={styles.muted}>
            {selectedArea
              ? `撮影エリア：${selectedArea.code} ${selectedArea.name}（投稿するとマップのこのエリアに載ります）`
              : '撮影エリア：選ばない'}
          </p>
          <p className={styles.muted}>投稿日時は「投稿する」を押した時刻が自動で入ります。</p>
        </div>

        {errors.submit && (
          <div className={styles.gap}>
            <Alert tone="error">{errors.submit}</Alert>
          </div>
        )}

        <div className={styles.actions}>
          <Button variant="secondary" size="lg" onClick={() => setStep('details')} disabled={submitting}>
            戻る
          </Button>
          <Button size="lg" onClick={submit} loading={submitting} icon={errors.submit ? <RefreshCw size={18} /> : <Send size={18} />}>
            {submitting ? 'アップロード中…' : errors.submit ? 'もう一度投稿する' : '投稿する'}
          </Button>
        </div>
      </div>
    );
  }

  /* ---------- 2. 詳しく書く ---------- */
  if (step === 'details' && image) {
    return (
      <div className={`${page.page} ${page.narrow}`}>
        <div className={styles.stepBar}>
          <button type="button" className={page.back} onClick={() => setStep('pick')}>
            <ArrowLeft size={16} /> 写真
          </button>
          <span className={styles.stepLabel}>2 / 3</span>
        </div>
        <div className={styles.detailsHead}>
          <span className={styles.thumb}>
            <PhotoImage src={image.url} width={1} height={1} alt="選んだ写真" lazy={false} rounded={false} />
          </span>
          <div>
            <h1 className={page.title}>写真について</h1>
            <p className={page.lead}>わかることだけで大丈夫です。</p>
          </div>
        </div>

        <div className={`${page.stack} ${styles.detailsForm}`}>
          {details}
          <Button size="lg" block onClick={toConfirm}>
            内容を確認する
          </Button>
        </div>
      </div>
    );
  }

  /* ---------- 1. 写真を選ぶ ---------- */
  return (
    <div className={`${page.page} ${page.narrow}`}>
      <div className={styles.stepBar}>
        <div>
          <p className={page.eyebrow}>POST</p>
          <h1 className={page.title}>写真を選ぶ</h1>
        </div>
        <button type="button" className={styles.next} onClick={toDetails} disabled={!image || preparing}>
          次へ <ChevronRight size={18} aria-hidden />
        </button>
      </div>
      {/* 投稿の入口は「投稿」タブと猫の図鑑ページの2つあるが、中身は同じ投稿であることを伝える */}
      <p className={styles.whereNote}>
        {selectedCat ? `「${selectedCat.name}」を選んだ状態で開いています。` : ''}
        投稿した写真は、アルバム・その猫の図鑑ページ・マップ（エリアを選んだとき）に載ります。どこから投稿しても同じ投稿です。
      </p>

      <div className={styles.pickBody}>
        <div className={styles.mediaCol}>
          <input
            ref={inputRef}
            type="file"
            accept={ACCEPTED_IMAGE_TYPES.join(',')}
            className="visually-hidden"
            aria-label="写真を選ぶ"
            onChange={(e) => {
              void pick(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
          {preparing ? (
            <div className={styles.drop}>
              <Spinner label="画像を準備しています…" />
            </div>
          ) : image ? (
            <div className={styles.preview}>
              <PhotoImage src={image.url} width={image.width} height={image.height} alt="選んだ写真のプレビュー" lazy={false} />
              <Button variant="secondary" size="sm" className={styles.change} icon={<RefreshCw size={14} />} onClick={() => inputRef.current?.click()}>
                写真を変更
              </Button>
            </div>
          ) : (
            <button
              type="button"
              className={[styles.drop, dragOver && styles.dragOver, errors.image && styles.dropError].filter(Boolean).join(' ')}
              onClick={() => inputRef.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                void pick(e.dataTransfer.files?.[0]);
              }}
            >
              <span className={styles.dropIcon}>
                <Camera size={30} strokeWidth={1.8} />
              </span>
              <span className={styles.dropTitle}>写真を撮る・選ぶ</span>
              <span className={styles.dropHint}>JPEG・PNG・WebP／10MBまで</span>
            </button>
          )}
          {errors.image && (
            <p className={styles.fieldError} role="alert">
              {errors.image}
            </p>
          )}
          <p className={styles.privacy}>位置情報などの撮影データは、アップロード前にこの端末の中で取り除きます。</p>
        </div>
        <SafetyNotes compact />
        <Button size="lg" block onClick={toDetails} disabled={!image || preparing}>
          次へ
        </Button>
      </div>
    </div>
  );
}

/** 2段階目の入力欄（猫・撮影日・エリア・キャプション） */
function DetailsFields(props: {
  cats: { id: string; name: string }[];
  catId: string | null;
  setCatId: (v: string | null) => void;
  takenOn: string;
  setTakenOn: (v: string) => void;
  areaId: string | null;
  setAreaId: (v: string | null) => void;
  caption: string;
  setCaption: (v: string) => void;
  errors: Errors;
}) {
  const { cats, catId, setCatId, takenOn, setTakenOn, areaId, setAreaId, caption, setCaption, errors } = props;
  return (
    <>
          <fieldset className={styles.fieldset}>
            <legend className={styles.legend}>写っている猫</legend>
            <div className={styles.catGrid}>
              {cats.map((c) => (
                <label key={c.id} className={[styles.catOption, catId === c.id && styles.selected].filter(Boolean).join(' ')}>
                  <input type="radio" name="cat" className="visually-hidden" checked={catId === c.id} onChange={() => setCatId(c.id)} />
                  <span className={styles.catIcon}>{catId === c.id ? <Check size={18} strokeWidth={2.6} /> : <Cat size={18} />}</span>
                  <span className={styles.catName}>{c.name}</span>
                </label>
              ))}
              <label className={[styles.catOption, catId === null && styles.selected].filter(Boolean).join(' ')}>
                <input type="radio" name="cat" className="visually-hidden" checked={catId === null} onChange={() => setCatId(null)} />
                <span className={styles.catIcon}>{catId === null ? <Check size={18} strokeWidth={2.6} /> : <CircleHelp size={18} />}</span>
                <span className={styles.catName}>
                  未分類
                  <small>どの猫かわからない</small>
                </span>
              </label>
            </div>
          </fieldset>

          <TextField
            label="撮影日"
            optional
            type="date"
            value={takenOn}
            max={todayISODate()}
            onChange={(e) => setTakenOn(e.target.value)}
            error={errors.takenOn}
            hint="わからなければ空欄のままで大丈夫です。"
          />

          <fieldset className={styles.fieldset}>
            <legend className={styles.legend}>
              撮影したエリア <span className={styles.optionalTag}>任意</span>
            </legend>
            <div className={styles.areaGrid}>
              <label className={[styles.areaOption, areaId === null && styles.selected].filter(Boolean).join(' ')}>
                <input type="radio" name="area" className="visually-hidden" checked={areaId === null} onChange={() => setAreaId(null)} />
                選ばない
              </label>
              {CAMPUS_AREAS.map((a) => (
                <label key={a.id} className={[styles.areaOption, areaId === a.id && styles.selected].filter(Boolean).join(' ')}>
                  <input type="radio" name="area" className="visually-hidden" checked={areaId === a.id} onChange={() => setAreaId(a.id)} />
                  <span className={styles.areaCode}>{a.code}</span>
                  {a.name}
                </label>
              ))}
            </div>
            <p className={styles.areaHint}>
              猫を見かけたエリアを選ぶと、マップでみんなに共有されます（正確な場所は保存しません）。
            </p>
          </fieldset>

          <TextField
            multiline
            label="キャプション"
            optional
            placeholder="写真についてひとこと（詳しい場所は書かないでください）"
            value={caption}
            maxCount={LIMITS.captionMax}
            onChange={(e) => setCaption(e.target.value)}
            error={errors.caption}
            rows={3}
          />

          <SafetyNotes />
    </>
  );
}
