import { ArrowLeft, Camera, Heart, PawPrint, RefreshCw } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { CatInfoList, NO_INFO } from '../components/cat/CatInfoList';
import { PhotoCard } from '../components/photo/PhotoCard';
import { PhotoFeed } from '../components/photo/PhotoFeed';
import { PhotoImage } from '../components/photo/PhotoImage';
import { SafetyNotes } from '../components/SafetyNotes';
import { Button, LinkButton } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { Spinner } from '../components/ui/Spinner';
import { useAsync } from '../hooks/useAsync';
import { api } from '../lib/api';
import page from './Page.module.css';
import styles from './CatProfilePage.module.css';

export function CatProfilePage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const cat = useAsync(() => api.getCat(id), [id]);
  // 「みんなのお気に入り」：この猫の写真のうち、いいねが多いもの
  const favorites = useAsync(() => api.listPosts({ cat: id, sort: 'popular', limit: 3 }), [id]);

  if (cat.loading) {
    return (
      <div className={page.center}>
        <Spinner label="読み込み中…" />
      </div>
    );
  }
  if (cat.error) {
    return (
      <div className={page.page}>
        <EmptyState
          icon={RefreshCw}
          tone="error"
          title="プロフィールを読み込めませんでした"
          description={cat.error}
          action={<Button variant="secondary" onClick={cat.reload}>もう一度読み込む</Button>}
        />
      </div>
    );
  }
  if (!cat.data) {
    return (
      <div className={page.page}>
        <EmptyState icon={PawPrint} title="猫が見つかりません" description="図鑑から選び直してください。" action={<LinkButton to="/cats">芝猫図鑑へ</LinkButton>} />
      </div>
    );
  }

  const c = cat.data;
  const favs = favorites.data?.items.filter((p) => p.likeCount > 0) ?? [];

  return (
    <div className={page.page}>
      <div className={page.backRow}>
        <button type="button" className={page.back} onClick={() => navigate('/cats')}>
          <ArrowLeft size={16} /> 芝猫図鑑
        </button>
      </div>

      <section className={styles.profile}>
        <div className={styles.mainPhoto}>
          <PhotoImage src={c.mainImageUrl} width={4} height={5} alt={`${c.name}のメイン写真`} lazy={false} />
          {!c.mainImageUrl && <p className={styles.noPhoto}>メイン写真はまだありません</p>}
        </div>
        <div className={styles.info}>
          <p className={page.eyebrow}>CAT PROFILE</p>
          <h1 className={styles.name}>{c.name}</h1>
          <p className={c.description ? styles.description : styles.descriptionEmpty}>{c.description ?? `紹介文：${NO_INFO}`}</p>
          <CatInfoList cat={c} />
          <p className={styles.policy}>
            プロフィール（特徴・性格など）は、確認できた情報だけを管理者がまとめています。気づいたことは写真のキャプションでシェアしてください。
          </p>
          <div className={styles.postBox}>
            <LinkButton to={`/post?cat=${c.id}`} icon={<Camera size={17} />}>
              {c.name}の写真を投稿
            </LinkButton>
            {/* 「図鑑用の別の投稿」があるように見えないよう、ふつうの投稿と同じであることを書いておく */}
            <p className={styles.postHint}>
              ふつうの投稿と同じです。「{c.name}」を選んだ状態で投稿画面が開き、写真はアルバムとこのページの両方に載ります。
            </p>
          </div>
        </div>
      </section>

      <section className={page.section} aria-label="みんなのお気に入り">
        <div className={page.sectionHead}>
          <div className={page.sectionTitle}>
            <span className={page.sectionEn}>FAVORITES</span>
            <h2 className={page.sectionJa}>みんなのお気に入り</h2>
            <p className={page.sectionNote}>{c.name}の写真のうち、いいねが多いもの</p>
          </div>
        </div>
        {favorites.loading ? (
          <Spinner />
        ) : favs.length > 0 ? (
          <div className={styles.favGrid}>
            {favs.map((p) => (
              <PhotoCard key={p.id} post={p} showDates />
            ))}
          </div>
        ) : (
          <EmptyState compact icon={Heart} title="まだありません" description="写真にいいねが集まると、ここに表示されます。" />
        )}
      </section>

      <section className={page.section} aria-label="投稿された写真">
        <div className={page.sectionHead}>
          <div className={page.sectionTitle}>
            <span className={page.sectionEn}>PHOTOS</span>
            <h2 className={page.sectionJa}>投稿された写真</h2>
            <p className={page.sectionNote}>新しい順</p>
          </div>
        </div>
        <PhotoFeed
          cat={c.id}
          empty={
            <EmptyState
              compact
              icon={Camera}
              title={`${c.name}の写真はまだありません`}
              action={<LinkButton to={`/post?cat=${c.id}`}>写真を投稿</LinkButton>}
            />
          }
        />
      </section>

      <div className={styles.safety}>
        <SafetyNotes compact />
      </div>
    </div>
  );
}
