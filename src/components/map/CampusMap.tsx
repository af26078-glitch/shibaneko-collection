import { LocateFixed, Maximize, Minus, Plus } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useMapView } from '../../hooks/useMapView';
import { CAMPUS_AREAS, MAP_SIZE } from '../../lib/areas';
import type { AreaSummary, CampusArea } from '../../lib/areas';
import { formatRelativeTime } from '../../lib/format';
import { MARKER_HEIGHT, MARKER_WIDTH, MAX_SCALE, ZOOM_STEP, centerOn, clusterAreas, minScale, splitScale, toFrame } from '../../lib/mapView';
import type { MarkerCluster, Point } from '../../lib/mapView';
import pinToday from '../../assets/icons/pin-today.svg';
import { PawPin } from './PawPin';
import styles from './CampusMap.module.css';

const BASE = import.meta.env.BASE_URL;
// 小さいエリア（バス乗り場 A・B）が上に重なって押しやすいよう、配列の逆順に描く
const DRAW_ORDER = [...CAMPUS_AREAS].reverse();

const place = (p: Point) => `translate(${p.x}px, ${p.y}px) translate(-50%, -50%)`;
const cx = (...names: (string | false | null | undefined)[]) => names.filter(Boolean).join(' ');

interface Props {
  selected: CampusArea | null;
  onSelect: (id: string) => void;
  /** エリアごとの枚数と、いちばん新しい投稿の日時。まだ読み込んでいないときは null */
  summary: Partial<Record<string, AreaSummary>> | null;
  /** 利用者の現在地（地図の外・使っていないときは null） */
  me: Point | null;
  /** 現在地の誤差の半径（地図の絵の px） */
  meRadius: number;
  /** 近くの猫のお知らせから開いた目撃地点 */
  sighting: Point | null;
  locating: boolean;
  /** 現在地ボタンを押したとき。地図の上の位置を返すと、そこまで動かす */
  onLocate: () => Promise<Point | null>;
}

/**
 * 拡大・縮小できるキャンパスの地図。足あとピンはエリアごとに 1 つ（正確な地点は出さない）。
 * ピンの大きさは倍率によらず一定で、重なるときは 1 つにまとめる。写真がまだないエリアにはピンを立てない。
 */
export function CampusMap({ selected, onSelect, summary, me, meRadius, sighting, locating, onLocate }: Props) {
  const { surfaceRef, frame, view, dragging, zoomed, onClickCapture, onSingleTap, zoomBy, flyTo, reset } = useMapView();

  // 普通の画像で足りない倍率になったら、拡大用の画像（縦横3倍）を読み込んで重ねる
  const [needsLarge, setNeedsLarge] = useState(false);
  const [largeReady, setLargeReady] = useState(false);
  useEffect(() => {
    if (view && view.scale * window.devicePixelRatio > 1.05) setNeedsLarge(true);
  }, [view]);

  // 選んだエリアのピンが枠の外にあるときは、見える位置まで動かす
  const ready = view !== null;
  useEffect(() => {
    if (!selected || !view || !frame) return;
    const label = { x: selected.label[0], y: selected.label[1] };
    const p = toFrame(view, label);
    const m = 40;
    if (p.x < m || p.y < m || p.x > frame.width - m || p.y > frame.height - m) flyTo(centerOn(label, view.scale, frame));
    // 選択が変わったときだけ動かす（選んだあとの移動のじゃまをしない）
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, ready]);

  // お知らせから開いたときは、目撃地点が見えるところまで動かす
  const shown = useRef<string | null>(null);
  const sightingKey = sighting ? `${sighting.x},${sighting.y}` : null;
  useEffect(() => {
    if (!sighting || !view || !frame || shown.current === sightingKey) return;
    shown.current = sightingKey;
    flyTo(centerOn(sighting, Math.max(view.scale, 0.7), frame));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sightingKey, ready]);

  const locate = async () => {
    const p = await onLocate();
    if (p && frame && view) flyTo(centerOn(p, Math.max(view.scale, 0.7), frame));
  };

  const pressMarker = (c: MarkerCluster) => {
    if (c.areas.length === 1) onSelect(c.areas[0].id);
    else if (frame && view) flyTo(centerOn(c, splitScale(c), frame));
  };

  const withPhotos = CAMPUS_AREAS.filter((a) => (summary?.[a.id]?.count ?? 0) > 0);
  const transform = view ? `translate(${view.x}px, ${view.y}px) scale(${view.scale})` : undefined;

  return (
    <div className={styles.map} role="group" aria-label="芝浦工業大学 大宮キャンパスの地図。足あとを押してエリアを選べます">
      <div ref={surfaceRef} className={cx(styles.surface, zoomed && styles.zoomed, dragging && styles.dragging)} onClickCapture={onClickCapture}>
        {view && (
          <>
            <img
              className={styles.image}
              src={`${BASE}campus-map.png`}
              width={MAP_SIZE.width}
              height={MAP_SIZE.height}
              alt=""
              draggable={false}
              style={{ transform }}
            />
            {needsLarge && (
              <img
                className={styles.image}
                src={`${BASE}campus-map-large.webp`}
                width={MAP_SIZE.width}
                height={MAP_SIZE.height}
                alt=""
                draggable={false}
                onLoad={() => setLargeReady(true)}
                style={{ transform, visibility: largeReady ? 'visible' : 'hidden' }}
              />
            )}

            {/* エリアの範囲。マーカーと同じ操作なので、読み上げ・キーボードの対象はマーカーだけにする */}
            <svg className={styles.areas} aria-hidden>
              <g transform={`translate(${view.x} ${view.y}) scale(${view.scale})`}>
                {DRAW_ORDER.map((a) => (
                  <polygon
                    key={a.id}
                    className={cx(styles.area, selected?.id === a.id && styles.areaSelected)}
                    points={a.points.map((p) => p.join(',')).join(' ')}
                    onClick={() => onSingleTap(() => onSelect(a.id))}
                  />
                ))}
              </g>
            </svg>

            {clusterAreas(withPhotos, view.scale).map((c) => {
              const p = toFrame(view, c);
              const single = c.areas.length === 1;
              const isSel = c.areas.some((a) => a.id === selected?.id);
              const items = c.areas.flatMap((a) => summary?.[a.id] ?? []);
              const total = items.reduce((sum, i) => sum + i.count, 0);
              const latest = items.map((i) => i.latestAt ?? '').sort().at(-1) ?? '';
              const name = c.areas.map((a) => `エリア${a.code} ${a.name}`).join('、');
              return (
                <button
                  key={c.areas.map((a) => a.id).join('+')}
                  type="button"
                  className={cx(styles.marker, isSel && styles.markerSelected)}
                  style={{
                    transform: `translate(${p.x}px, ${p.y}px) translate(-50%, -50%)`,
                    width: MARKER_WIDTH,
                    height: MARKER_HEIGHT,
                  }}
                  aria-pressed={single ? isSel : undefined}
                  aria-label={`${name}（写真${total}枚・最新 ${formatRelativeTime(latest)}）${single ? '' : '。押すと拡大して分かれます'}`}
                  onClick={() => pressMarker(c)}
                >
                  <PawPin count={total} latestAt={latest} selected={isSel} />
                </button>
              );
            })}

            {sighting && (
              <span className={styles.sighting} style={{ transform: place(toFrame(view, sighting)) }} role="img" aria-label="猫が目撃された場所">
                <img src={pinToday} alt="" draggable={false} />
              </span>
            )}
            {me && (
              <span className={styles.me} style={{ transform: place(toFrame(view, me)) }} role="img" aria-label="現在地">
                <span className={styles.meHalo} style={{ width: meRadius * 2 * view.scale, height: meRadius * 2 * view.scale }} />
                <span className={styles.meDot} />
              </span>
            )}
          </>
        )}
      </div>

      <div className={styles.controls}>
        <button type="button" onClick={() => zoomBy(ZOOM_STEP)} disabled={!view || view.scale >= MAX_SCALE * 0.999} aria-label="地図を拡大">
          <Plus size={20} aria-hidden />
        </button>
        <button
          type="button"
          onClick={() => zoomBy(1 / ZOOM_STEP)}
          disabled={!view || !frame || view.scale <= minScale(frame) * 1.001}
          aria-label="地図を縮小"
        >
          <Minus size={20} aria-hidden />
        </button>
        <button type="button" onClick={reset} disabled={!view} aria-label="地図を最初の表示に戻す">
          <Maximize size={18} aria-hidden />
        </button>
        <button type="button" onClick={() => void locate()} disabled={locating} aria-label="現在地を表示" className={cx(me && styles.locateOn)}>
          <LocateFixed size={20} aria-hidden />
        </button>
      </div>
    </div>
  );
}
