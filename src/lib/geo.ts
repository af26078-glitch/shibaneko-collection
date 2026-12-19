/**
 * 緯度・経度の計算。距離（Haversine）と、キャンパスの地図の絵の上の位置への変換。
 * 近くの猫のお知らせは「距離」で判定し、地図の絵は表示にだけ使う。
 */
import type { Sighting } from './api/types';
import { MAP_SIZE } from './areas';
import type { Point } from './mapView';

export interface LatLng {
  latitude: number;
  longitude: number;
}

/** 選べる通知範囲（m）。増やすときは DB の check 制約（notification_preferences.nearby_radius）も合わせる */
export const NEARBY_RADII = [100, 300, 500] as const;
export type NearbyRadius = (typeof NEARBY_RADII)[number];
export const DEFAULT_NEARBY_RADIUS: NearbyRadius = 300;
/** この時間より前の投稿は知らせない。DB の recent_sightings() の「1 hour」と合わせる */
export const SIGHTING_MAX_AGE_MS = 60 * 60 * 1000;

const EARTH_RADIUS_M = 6_371_000;
const rad = (deg: number) => (deg * Math.PI) / 180;

/** 2地点の距離（m）。Haversine formula */
export function distanceMeters(a: LatLng, b: LatLng): number {
  const dLat = rad(b.latitude - a.latitude);
  const dLng = rad(b.longitude - a.longitude);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** 「約200m」。位置の誤差があるので10m単位にする */
export function formatDistance(meters: number): string {
  if (meters >= 1000) return `約${(meters / 1000).toFixed(1)}km`;
  return `約${Math.max(10, Math.round(meters / 10) * 10)}m`;
}

export interface NearbyHit {
  sighting: Sighting;
  distance: number;
}

/** 知らせる目撃投稿を、近い順に返す（1時間以内・範囲内・自分以外・まだ知らせていないもの） */
export function findNearby(input: {
  position: LatLng;
  sightings: readonly Sighting[];
  radius: number;
  myId: string;
  notified: ReadonlySet<string>;
  now?: Date;
}): NearbyHit[] {
  const now = (input.now ?? new Date()).getTime();
  return input.sightings
    .filter((s) => {
      const age = now - new Date(s.createdAt).getTime();
      // 端末の時計のずれで、少しだけ未来に見えることがある
      return age <= SIGHTING_MAX_AGE_MS && age > -5 * 60 * 1000 && s.userId !== input.myId && !input.notified.has(s.postId);
    })
    .map((sighting) => ({ sighting, distance: distanceMeters(input.position, sighting) }))
    .filter((h) => h.distance <= input.radius)
    .sort((a, b) => a.distance - b.distance);
}

/** 通知の文面。何件かまとめて見つかったときは、いちばん近いものを伝える */
export function nearbyMessage(hits: readonly NearbyHit[]): { title: string; body: string } {
  const more = hits.length > 1 ? `（ほかに${hits.length - 1}件）` : '';
  return {
    title: '🐈 近くで芝猫の目撃情報がありました！',
    body: `現在地から${formatDistance(hits[0].distance)}の場所で芝猫が目撃されました${more}。マップで確認してみましょう！`,
  };
}

// ---- キャンパス ----

/** 大宮キャンパスのまわり。投稿に場所を記録できるのはこの中だけ（DB の制約と同じ値）。自宅などを記録しないため */
export const CAMPUS_BOUNDS = { south: 35.9485, north: 35.9565, west: 139.651, east: 139.6585 } as const;

export function isOnCampus({ latitude, longitude }: LatLng): boolean {
  const b = CAMPUS_BOUNDS;
  return latitude >= b.south && latitude <= b.north && longitude >= b.west && longitude <= b.east;
}

const ORIGIN: LatLng = { latitude: 35.9518, longitude: 139.6548 };
const M_PER_LAT = 110_950;
const M_PER_LNG = 111_320 * Math.cos(rad(ORIGIN.latitude));

/**
 * 地図の絵の位置 [x, y]（px）と、実際の位置 [東, 北]（ORIGIN からの m）の対応。
 * 実際の位置は OpenStreetMap の建物から測った（© OpenStreetMap contributors）。
 * 地図の絵を差し替えるときは、ここも測り直す。
 */
const ANCHORS: readonly (readonly [number, number, number, number])[] = [
  [1122, 520, -77, -211], // 生協
  [1190, 655, -174, -233], // 第3クラブ
  [1110, 658, -169, -177], // 守衛所
  [960, 655, -142, -83], // 大学会館
  [842, 660, -122, -7], // 3号館
  [748, 695, -129, 56], // 4号館
  [735, 525, -11, 41], // 5号館
  [617, 622, -54, 132], // 図書館
  [490, 545, 11, 199], // 9号館
  [727, 400, 62, 19], // 6号館
  [693, 417, 68, 42], // 8号館
  [790, 450, 23, -11], // 先端
  [880, 525, -40, -55], // 第1体育館
  [880, 445, 8, -70], // 第2体育館
  [890, 380, 53, -81], // 第1クラブ
  [600, 345, 119, 88], // 総合G
  [800, 380, 66, -33], // テニス北
  [825, 315, 98, -60], // テニス南
  [568, 165, 207, 126], // 白亜寮
  [465, 280, 176, 190], // 弓道
  [247, 658, -16, 372], // 第2G
  [232, 350, 184, 341], // 国際寮
];

/** 対応点全体にいちばん合う、拡大・回転・移動（最小二乗法） */
const AFFINE = (() => {
  const n = ANCHORS.length;
  const mean = (i: number) => ANCHORS.reduce((s, a) => s + a[i], 0) / n;
  const [mx, my, me, mn] = [0, 1, 2, 3].map(mean);
  let ee = 0, en = 0, nn = 0, ex = 0, nx = 0, ey = 0, ny = 0;
  for (const [x, y, e0, n0] of ANCHORS) {
    const e = e0 - me;
    const no = n0 - mn;
    ee += e * e;
    en += e * no;
    nn += no * no;
    ex += e * (x - mx);
    nx += no * (x - mx);
    ey += e * (y - my);
    ny += no * (y - my);
  }
  const det = ee * nn - en * en;
  const solve = (p: number, q: number) => [(nn * p - en * q) / det, (ee * q - en * p) / det];
  const [ax, bx] = solve(ex, nx);
  const [ay, by] = solve(ey, ny);
  return (e: number, no: number): Point => ({ x: mx + ax * (e - me) + bx * (no - mn), y: my + ay * (e - me) + by * (no - mn) });
})();

/**
 * 緯度・経度 → 地図の絵の上の位置。地図の外なら null。
 * 絵は正確な縮尺ではないので、近くの対応点のずれで補正する（建物での誤差はおよそ10m以内）。
 */
export function toCampusMap(p: LatLng): Point | null {
  if (!isOnCampus(p)) return null;
  const e = (p.longitude - ORIGIN.longitude) * M_PER_LNG;
  const n = (p.latitude - ORIGIN.latitude) * M_PER_LAT;
  const base = AFFINE(e, n);
  let w = 0, dx = 0, dy = 0;
  for (const [x, y, ae, an] of ANCHORS) {
    const weight = 1 / ((ae - e) ** 2 + (an - n) ** 2 + 25);
    const fitted = AFFINE(ae, an);
    w += weight;
    dx += weight * (x - fitted.x);
    dy += weight * (y - fitted.y);
  }
  const at = { x: base.x + dx / w, y: base.y + dy / w };
  return at.x < 0 || at.y < 0 || at.x > MAP_SIZE.width || at.y > MAP_SIZE.height ? null : at;
}
