import { Camera, Sparkles, X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { PageHeader, headerIconClass } from '../components/layout/PageHeader';
import { AreaPosts } from '../components/map/AreaPosts';
import { CampusMap } from '../components/map/CampusMap';
import { PawLegend } from '../components/map/PawPin';
import { PhotoFeed } from '../components/photo/PhotoFeed';
import { CatIcon } from '../components/ui/CatIcon';
import { EmptyState } from '../components/ui/EmptyState';
import { useAsync } from '../hooks/useAsync';
import { useToast } from '../components/ui/Toast';
import { useNearby } from '../nearby/NearbyContext';
import { api } from '../lib/api';
import { CAMPUS_AREAS, MAP_PX_PER_M, findArea } from '../lib/areas';
import { toMessage } from '../lib/errors';
import { LocationError, locationProblemText } from '../lib/geolocation';
import { distanceMeters, formatDistance, toCampusMap } from '../lib/geo';
import { formatRelativeTime } from '../lib/format';
import page from './Page.module.css';
import styles from './MapPage.module.css';

/**
 * 芝猫マップ：キャンパスを大まかなエリアに分け、エリアごとに足あとと写真の枚数を出す。
 * 猫を見かけた場所をみんなで共有するための地図。ただし正確な地点は出さない（足あとはエリアの中心に置く）。
 * 例外として、近くの猫のお知らせ（?sighting=）から開いたときだけ、その目撃地点を出す（投稿から1時間だけ）。
 * 地図の拡大・縮小とピンは CampusMap、ピンを押したときの投稿は AreaPosts が受け持つ。
 */
export function MapPage() {
  const [params, setParams] = useSearchParams();
  const selected = findArea(params.get('area'));
  const summary = useAsync(() => api.summarizeAreas(), []);
  const photosRef = useRef<HTMLElement>(null);
  const postsRef = useRef<HTMLDivElement>(null);
  /** 地図から選んだ直後だけ true。新しい投稿の欄が画面に出てから、見える位置まで送る */
  const revealPosts = useRef(false);
  const selectedId = selected?.id;
  useEffect(() => {
    if (!selectedId || !revealPosts.current) return;
    revealPosts.current = false;
    postsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [selectedId]);

  const scrollToPhotos = () => photosRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  /** 下の一覧から選んだときは写真の欄まで送る。地図から選んだときは、地図のすぐ下に出る新しい投稿が見える分だけ送る */
  const select = (id: string | null, fromMap = false) => {
    const next = new URLSearchParams(params);
    const choosing = Boolean(id && id !== selected?.id);
    if (choosing && id) next.set('area', id);
    else next.delete('area');
    setParams(next, { replace: true });
    revealPosts.current = choosing && fromMap;
    if (choosing && !fromMap) requestAnimationFrame(scrollToPhotos);
  };

  // ---- 現在地と、お知らせから開いた目撃地点 ----
  const { status, position, startLocation, stopLocation } = useNearby();
  const toast = useToast();
  const me = position ? toCampusMap(position) : null;
  const locationProblem = position ? null : locationProblemText(status);
  const sightingId = params.get('sighting');
  const sightings = useAsync(async () => (sightingId ? await api.listRecentSightings() : []), [sightingId]);
  const sighting = sightings.data?.find((s) => s.postId === sightingId) ?? null;
  const sightingPoint = sighting ? toCampusMap(sighting) : null;

  const locate = async () => {
    try {
      return toCampusMap(position ?? (await startLocation()));
    } catch (e) {
      // 位置情報が使えない理由は、地図の下に出している
      if (!(e instanceof LocationError)) toast(toMessage(e), 'error');
      return null;
    }
  };
  const closeSighting = () => {
    const next = new URLSearchParams(params);
    next.delete('sighting');
    setParams(next, { replace: true });
  };

  const countOf = (id: string) => summary.data?.[id]?.count ?? 0;
  /** いちばん新しい投稿が「いつ」か（最近どのあたりで見かけられているかの目安） */
  const latestOf = (id: string) => {
    const at = summary.data?.[id]?.latestAt;
    return at ? `最新 ${formatRelativeTime(at)}` : 'まだなし';
  };

  // 新しい投稿があったエリアから順に並べる。まだ写真がないエリアは最後
  const at = (id: string) => summary.data?.[id]?.latestAt ?? '';
  const areas = [...CAMPUS_AREAS].sort((a, b) => at(b.id).localeCompare(at(a.id)));
  // 何も選んでいないときは、いちばん新しいエリアを緑にする
  const highlighted = selected?.id ?? (at(areas[0].id) ? areas[0].id : null);

  return (
    <div className={page.page}>
      <PageHeader title="マップ">
        <Link to="/cats" className={headerIconClass} aria-label="芝猫図鑑">
          <CatIcon name="zukan" />
        </Link>
        <Link to="/album" className={headerIconClass} aria-label="アルバム">
          <CatIcon name="album" />
        </Link>
      </PageHeader>

      <p className={styles.notice}>猫を見かけた場所を、みんなでエリアごとに共有する地図です。猫に会うときは、マナーを守ってください。</p>

      <CampusMap
        selected={selected}
        onSelect={(id) => select(id, true)}
        summary={summary.data ?? null}
        me={me}
        meRadius={Math.min(position?.accuracy ?? 0, 150) * MAP_PX_PER_M}
        sighting={sightingPoint}
        locating={status === 'locating'}
        onLocate={locate}
      />
      <PawLegend />

      {status === 'locating' && <p className={styles.location}>現在地を調べています…</p>}
      {status === 'ask' && <p className={styles.location}>現在地を使うには、地図の左にある現在地ボタンを押してください。</p>}
      {locationProblem && <p className={styles.location} role="alert">{locationProblem}</p>}
      {position && (
        <p className={styles.location}>
          {me ? '● 現在地を表示しています' : 'いまはキャンパスの地図の外にいます'}
          <button type="button" onClick={() => void stopLocation().catch((e) => toast(toMessage(e), 'error'))}>
            現在地を使うのをやめる
          </button>
        </p>
      )}

      {sightingId && !sightings.loading && (
        <section className={styles.sighting} aria-live="polite">
          <div className={styles.sightingText}>
            <h2>{sighting ? '近くで目撃された芝猫' : 'この目撃情報の場所は表示できません'}</h2>
            <p>
              {sighting
                ? `${position ? `現在地から${formatDistance(distanceMeters(position, sighting))}・` : ''}${formatRelativeTime(sighting.createdAt)}の投稿`
                : (sightings.error ?? '場所を表示するのは、投稿から1時間だけです。')}
            </p>
            <Link to={`/posts/${sightingId}`}>投稿を見る</Link>
          </div>
          <button type="button" className={headerIconClass} onClick={closeSighting} aria-label="目撃情報を閉じる">
            <X size={22} aria-hidden />
          </button>
        </section>
      )}

      <div ref={postsRef} className={styles.posts}>
        {selected && <AreaPosts key={selected.id} area={selected} onClose={() => select(null)} onShowAll={scrollToPhotos} />}
      </div>

      <section className={styles.areas}>
        <h2 className={styles.areasTitle}>猫がいたところ</h2>
        <div className={styles.areaList} role="radiogroup" aria-label="エリアを選ぶ">
          {areas.map((a) => (
            <button
              key={a.id}
              type="button"
              role="radio"
              aria-checked={selected?.id === a.id}
              className={[styles.bubble, highlighted === a.id && styles.bubbleOn].filter(Boolean).join(' ')}
              onClick={() => select(a.id)}
            >
              <span className={styles.code}>{a.code}</span>
              <span className={styles.bubbleText}>
                {a.name}・{summary.loading ? '…' : latestOf(a.id)}
              </span>
            </button>
          ))}
        </div>
        <p className={styles.hint}>足あとをタップすると、その場所の写真が見られます</p>
      </section>

      <section ref={photosRef} className={styles.photos} aria-live="polite">
        {selected && (
          <>
            <div className={styles.photosHead}>
              <div className={styles.photosTitle}>
                <h2>{selected.name}</h2>
                <p>{summary.loading ? '…' : `ここで撮られた写真 ${countOf(selected.id)}枚`}</p>
              </div>
              <button type="button" className={headerIconClass} onClick={() => select(null)} aria-label="エリアの選択をやめる">
                <X size={22} aria-hidden />
              </button>
            </div>
            <PhotoFeed
              key={selected.id}
              area={selected.id}
              layout="cards"
              empty={<EmptyState compact icon={Camera} title="このエリアの写真はまだありません" />}
            />
          </>
        )}
      </section>

      {/* スマホの下のタブにも右上のアイコンにもない画面への入口 */}
      <Link to="/home" className={styles.more}>
        <Sparkles size={18} aria-hidden />
        今日の芝猫・新着を見る
      </Link>
    </div>
  );
}
