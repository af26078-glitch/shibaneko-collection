import { BookOpen, Camera, ChevronDown, Images, MapPinOff, ShieldCheck, Sparkles, X } from 'lucide-react';
import { useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { PhotoFeed } from '../components/photo/PhotoFeed';
import { EmptyState } from '../components/ui/EmptyState';
import { useAsync } from '../hooks/useAsync';
import { api } from '../lib/api';
import { CAMPUS_AREAS, MAP_SIZE, findArea } from '../lib/areas';
import { formatRelativeTime } from '../lib/format';
import page from './Page.module.css';
import styles from './MapPage.module.css';

/**
 * 芝猫マップ：キャンパスを大まかなエリアに分け、エリアごとの写真の枚数を出す。
 * 猫を見かけた場所をみんなで共有するための地図。ただし正確な地点やピンは出さない（エリア単位）。
 * スマホで見ることが多いので、スマホの画面幅に地図を収め、PC でもスマホに近い幅で出す。
 * （足跡の表示は、位置情報の機能を作るときに一緒に入れる予定）
 */
export function MapPage() {
  const [params, setParams] = useSearchParams();
  const selected = findArea(params.get('area'));
  const summary = useAsync(() => api.summarizeAreas(), []);
  const photosRef = useRef<HTMLElement>(null);

  const select = (id: string | null) => {
    const next = new URLSearchParams(params);
    const choosing = Boolean(id && id !== selected?.id);
    if (choosing && id) next.set('area', id);
    else next.delete('area');
    setParams(next, { replace: true });
    // 選んだら、そのエリアの写真が見えるところまで送る（スマホでは写真が画面の外にあるため）
    if (choosing) requestAnimationFrame(() => photosRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };

  const countOf = (id: string) => summary.data?.[id]?.count ?? 0;
  /** いちばん新しい投稿が「いつ」か（最近どのあたりで見かけられているかの目安） */
  const latestOf = (id: string) => {
    const at = summary.data?.[id]?.latestAt;
    return at ? `最新 ${formatRelativeTime(at)}` : 'まだなし';
  };

  // 小さいエリア（バス乗り場 A・B）が上に重なって押しやすいよう、配列の逆順に描く
  const drawOrder = [...CAMPUS_AREAS].reverse();

  return (
    <div className={`${page.page} ${styles.page}`}>
      <div className={styles.titleRow}>
        <p className={page.eyebrow}>SHIBANEKO MAP</p>
        <h1 className={page.title}>芝猫マップ</h1>
      </div>

      <div className={styles.notice} role="note">
        <ShieldCheck size={16} className={styles.noticeIcon} aria-hidden />
        <p>猫を見かけた場所を、みんなでエリアごとに共有する地図です。猫に会うときは、マナーを守ってください。</p>
      </div>

      {/* スマホの画面幅にぴったり収める（横スクロールなし）。PC でもスマホに近い大きさで出す */}
      <div className={styles.map}>
        <svg
          className={styles.mapSvg}
          viewBox={`0 0 ${MAP_SIZE.width} ${MAP_SIZE.height}`}
          role="group"
          aria-label="芝浦工業大学 大宮キャンパスの地図。エリアを押して選べます"
        >
          <image href={`${import.meta.env.BASE_URL}campus-map.png`} width={MAP_SIZE.width} height={MAP_SIZE.height} />
          {drawOrder.map((a) => {
            const isSel = selected?.id === a.id;
            const n = countOf(a.id);
            return (
              <g
                key={a.id}
                className={[styles.area, isSel && styles.selected, selected && !isSel && styles.dimmed].filter(Boolean).join(' ')}
                role="button"
                tabIndex={0}
                aria-pressed={isSel}
                aria-label={`エリア${a.code} ${a.name}（写真${n}枚）`}
                onClick={() => select(a.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    select(a.id);
                  }
                }}
              >
                <polygon points={a.points.map((p) => p.join(',')).join(' ')} />
              </g>
            );
          })}
          {/* 吹き出しはエリアの線より後に描いて、ほかのエリアの線に隠れないようにする */}
          {drawOrder.map((a) => {
            const isSel = selected?.id === a.id;
            return (
              <g
                key={a.id}
                className={[styles.bubble, isSel && styles.bubbleSelected, selected && !isSel && styles.bubbleDimmed].filter(Boolean).join(' ')}
                transform={`translate(${a.label[0]} ${a.label[1]})`}
                onClick={() => select(a.id)}
                aria-hidden
              >
                {/* スマホで読める大きさにするため、吹き出しは地図の縮尺に対して大きめ */}
                <rect x={-86} y={-44} width={172} height={88} rx={44} />
                <text x={-40} y={17} className={styles.bubbleCode}>
                  {a.code}
                </text>
                <text x={8} y={17} className={styles.bubbleCount}>
                  {summary.loading ? '…' : countOf(a.id)}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
      <p className={styles.mapHint}>英字はエリア、数字は写真の枚数です。地図か下のボタンでエリアを選べます。</p>

      <div className={styles.areaList} role="radiogroup" aria-label="エリアを選ぶ">
        {CAMPUS_AREAS.map((a) => (
          <button
            key={a.id}
            type="button"
            role="radio"
            aria-checked={selected?.id === a.id}
            className={styles.areaChip}
            onClick={() => select(a.id)}
          >
            <span className={styles.chipCode}>{a.code}</span>
            <span className={styles.chipName}>{a.name}</span>
            <span className={styles.chipCount}>{summary.loading ? '…' : `${countOf(a.id)}枚・${latestOf(a.id)}`}</span>
          </button>
        ))}
      </div>

      <section ref={photosRef} className={`${page.section} ${styles.photos}`} aria-live="polite">
        {selected ? (
          <>
            <div className={styles.photosHead}>
              <span className={styles.photosCode}>{selected.code}</span>
              <div className={styles.photosTitle}>
                <h2>{selected.name}の写真</h2>
                <p>
                  {summary.loading ? '…' : `${countOf(selected.id)}枚・${latestOf(selected.id)}`}・新しい順
                </p>
              </div>
              <button type="button" className={styles.photosClose} onClick={() => select(null)} aria-label="エリアの選択をやめる">
                <X size={18} aria-hidden />
              </button>
            </div>
            <PhotoFeed
              key={selected.id}
              area={selected.id}
              layout="cards"
              empty={<EmptyState compact icon={Camera} title="このエリアの写真はまだありません" />}
            />
          </>
        ) : (
          <EmptyState
            compact
            icon={MapPinOff}
            title="エリアを選んでください"
            description="地図か上のボタンからエリアを選ぶと、そのあたりで撮られた写真が並びます。"
          />
        )}
      </section>

      {/* 図鑑・アルバムなどへの入口（下のタブにない画面）。地図と写真を先に見せるため、いちばん下に置く */}
      <nav className={styles.shortcuts} aria-label="ほかの画面">
        <p className={styles.shortcutsTitle}>
          <ChevronDown size={14} aria-hidden />
          ほかの画面
        </p>
        <Link to="/home" className={styles.shortcut}>
          <Sparkles size={18} aria-hidden />
          今日の芝猫・新着
        </Link>
        <Link to="/cats" className={styles.shortcut}>
          <BookOpen size={18} aria-hidden />
          芝猫図鑑
        </Link>
        <Link to="/album" className={styles.shortcut}>
          <Images size={18} aria-hidden />
          アルバム
        </Link>
      </nav>
    </div>
  );
}
