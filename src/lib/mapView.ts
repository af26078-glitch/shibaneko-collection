/**
 * 芝猫マップの表示位置の計算（拡大・縮小、移動、マーカーのまとめ）。画面に依存しない関数だけを置く。
 * 「地図の座標」は campus-map.png（1479×939px）上の位置、「枠の座標」は画面に見えている地図の枠の左上からの px。
 * 枠の座標 = 地図の座標 × scale + (x, y)
 */
import { CAMPUS_AREAS, MAP_SIZE } from './areas';
import type { CampusArea } from './areas';
import { daysSince } from './format';

export interface Size {
  width: number;
  height: number;
}
export interface Point {
  x: number;
  y: number;
}
export interface MapView extends Point {
  scale: number;
}

/** いちばん拡大したときの倍率（地図の 1px を画面の何 px で出すか）。拡大用の画像（3倍）でぼやけない範囲 */
export const MAX_SCALE = 1.5;
/** ボタン・ダブルクリック 1 回で拡大する割合 */
export const ZOOM_STEP = 1.6;

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** 地図全体がちょうど収まる倍率（これより縮小はしない） */
export function minScale(frame: Size): number {
  return Math.min(frame.width / MAP_SIZE.width, frame.height / MAP_SIZE.height);
}

/** 倍率と位置を範囲内に収める。枠より地図が小さい向きは中央に置く */
export function clampView(view: MapView, frame: Size): MapView {
  const scale = clamp(view.scale, minScale(frame), MAX_SCALE);
  const fit = (pos: number, frameLen: number, mapLen: number) =>
    mapLen <= frameLen ? (frameLen - mapLen) / 2 : clamp(pos, frameLen - mapLen, 0);
  return {
    scale,
    x: fit(view.x, frame.width, MAP_SIZE.width * scale),
    y: fit(view.y, frame.height, MAP_SIZE.height * scale),
  };
}

/** 枠の中の点 at の下にある場所を動かさずに、倍率だけを変える */
export function zoomAt(view: MapView, at: Point, scale: number, frame: Size): MapView {
  const next = clamp(scale, minScale(frame), MAX_SCALE);
  const k = next / view.scale;
  return clampView({ scale: next, x: at.x - (at.x - view.x) * k, y: at.y - (at.y - view.y) * k }, frame);
}

/** 地図の座標の点を、枠の中央に置く */
export function centerOn(p: Point, scale: number, frame: Size): MapView {
  const s = clamp(scale, minScale(frame), MAX_SCALE);
  return clampView({ scale: s, x: frame.width / 2 - p.x * s, y: frame.height / 2 - p.y * s }, frame);
}

/** 最初の表示：すべてのエリアがちょうど入る大きさ（まわりの余白を省くぶん、全体表示より大きい） */
export function initialView(frame: Size): MapView {
  const xs = CAMPUS_AREAS.flatMap((a) => a.points.map((p) => p[0]));
  const ys = CAMPUS_AREAS.flatMap((a) => a.points.map((p) => p[1]));
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const pad = 24;
  const scale = Math.min(frame.width / (x1 - x0 + pad * 2), frame.height / (y1 - y0 + pad * 2));
  return centerOn({ x: (x0 + x1) / 2, y: (y0 + y1) / 2 }, scale, frame);
}

export function toFrame(view: MapView, p: Point): Point {
  return { x: p.x * view.scale + view.x, y: p.y * view.scale + view.y };
}

// ---- マーカーのまとめ（クラスタリング） ----

/** 1つのマーカー。重なるエリアがあれば 2 つ以上のエリアを持つ */
export interface MarkerCluster extends Point {
  areas: CampusArea[];
}

/** マーカーの見た目の大きさ（px）。地図を拡大しても変わらない */
export const MARKER_HEIGHT = 32;
export const MARKER_WIDTH = 60;

/** 足あとの新しさ。today＝今日（緑）、recent＝1〜3日前（グレー）、old＝4日以上前（薄いグレー） */
export type PawRecency = 'today' | 'recent' | 'old';

export function pawRecency(latestAt: string, now: Date = new Date()): PawRecency {
  const days = daysSince(latestAt, now);
  return days < 1 ? 'today' : days <= 3 ? 'recent' : 'old';
}

/** 足あとの数。写真が 1〜2枚＝1、3枚＝2、4枚以上＝3 */
export const pawSteps = (count: number): 1 | 2 | 3 => (count >= 4 ? 3 : count === 3 ? 2 : 1);

function overlaps(a: MarkerCluster, b: MarkerCluster, scale: number): boolean {
  return Math.abs(a.x - b.x) * scale < MARKER_WIDTH && Math.abs(a.y - b.y) * scale < MARKER_HEIGHT;
}

/** 今の倍率で重なるマーカーを 1 つにまとめる。位置は含まれるエリアの真ん中 */
export function clusterAreas(areas: readonly CampusArea[], scale: number): MarkerCluster[] {
  const clusters: MarkerCluster[] = areas.map((a) => ({ areas: [a], x: a.label[0], y: a.label[1] }));
  const mergeOnce = (): boolean => {
    for (let i = 0; i < clusters.length; i++) {
      for (let j = i + 1; j < clusters.length; j++) {
        if (!overlaps(clusters[i], clusters[j], scale)) continue;
        const members = [...clusters[i].areas, ...clusters[j].areas];
        const mean = (k: 0 | 1) => members.reduce((sum, a) => sum + a.label[k], 0) / members.length;
        clusters[i] = { areas: members, x: mean(0), y: mean(1) };
        clusters.splice(j, 1);
        return true;
      }
    }
    return false;
  };
  while (mergeOnce());
  return clusters;
}

/** まとまったマーカーが分かれる倍率（少し余裕をもたせる） */
export function splitScale(cluster: MarkerCluster): number {
  let scale = 0;
  cluster.areas.forEach((a, i) => {
    for (const b of cluster.areas.slice(i + 1)) {
      const dx = Math.abs(a.label[0] - b.label[0]);
      const dy = Math.abs(a.label[1] - b.label[1]);
      scale = Math.max(scale, Math.min(MARKER_WIDTH / dx, MARKER_HEIGHT / dy));
    }
  });
  return Math.min(MAX_SCALE, scale * 1.5);
}
