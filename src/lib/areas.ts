/**
 * 芝猫マップのエリア。場所は「大まかなエリア」単位だけで扱い、正確な地点は持たない。
 * 座標は public/campus-map.png（1479×939px）上の多角形。Phase 2 で campus_areas テーブルに移す。
 * 名前と範囲は仮のもの。正式に決まったらここを書き換える。
 * 地図に描くときは、小さいエリア（バス乗り場）が手前に来るよう MapPage で逆順に描く。
 */
export const MAP_SIZE = { width: 1479, height: 939 } as const;

/** 地図の絵のおよその縮尺（1m が何 px か。src/lib/geo.ts の対応点から測った） */
export const MAP_PX_PER_M = 1.53;

export interface CampusArea {
  id: string;
  code: string;
  name: string;
  /** 地図画像上の多角形（px） */
  points: readonly [number, number][];
  /** 枚数の吹き出しを置く位置（px） */
  label: readonly [number, number];
}

// 並び順＝表示の順番（A から）。バス乗り場は写真を撮る人が多いので先頭にした（2026-12）：A＝東大宮駅行き、B＝岩槻駅行き。
// 2026-12-19：範囲を手描きの指定に合わせた。B は東側の A のすぐ下、C は生協・食堂棟まわりだけ、G は総合グラウンドと西側。
// id（area-a など）は保存済みの投稿が参照しているので変えない。表示用の記号は code だけを使う。
export const CAMPUS_AREAS: readonly CampusArea[] = [
  {
    id: 'area-f',
    code: 'A',
    name: 'スクールバス乗り場（東大宮駅行き）',
    points: [
      [1090, 600],
      [1250, 600],
      [1250, 690],
      [1090, 690],
    ],
    label: [1170, 645],
  },
  {
    id: 'area-g',
    code: 'B',
    name: 'スクールバス乗り場（岩槻駅行き）',
    points: [
      [1065, 690],
      [1250, 690],
      [1250, 800],
      [1065, 800],
    ],
    label: [1170, 752],
  },
  {
    id: 'area-e',
    code: 'C',
    name: '生協・東側',
    points: [
      [1040, 380],
      [1225, 350],
      [1245, 600],
      [1040, 600],
    ],
    label: [1140, 470],
  },
  {
    id: 'area-d',
    code: 'D',
    name: '2〜3号館まわり',
    points: [
      [810, 470],
      [1040, 470],
      [1040, 770],
      [810, 770],
    ],
    label: [925, 560],
  },
  {
    id: 'area-c',
    code: 'E',
    name: '図書館・芝生広場まわり',
    points: [
      [400, 470],
      [810, 470],
      [810, 770],
      [400, 770],
    ],
    label: [640, 560],
  },
  {
    id: 'area-b',
    code: 'F',
    name: 'テニスコート・北側',
    points: [
      [725, 200],
      [1110, 210],
      [1110, 370],
      [1040, 380],
      [1040, 470],
      [725, 470],
    ],
    label: [835, 435],
  },
  {
    id: 'area-a',
    code: 'G',
    name: 'グラウンド・西側',
    points: [
      [60, 215],
      [725, 205],
      [725, 470],
      [400, 470],
      [400, 935],
      [60, 935],
    ],
    label: [250, 600],
  },
];

export function findArea(id: string | null | undefined): CampusArea | null {
  return CAMPUS_AREAS.find((a) => a.id === id) ?? null;
}

/** エリアごとのまとめ（地図の吹き出しと一覧で使う） */
export interface AreaSummary {
  /** そのエリアで撮られた写真の枚数 */
  count: number;
  /** いちばん新しい投稿の日時（どのくらい最近見かけたかの目安） */
  latestAt: string | null;
}
