/**
 * Masonry レイアウト：各アイテムを「その時点で一番短い列」に順番に入れる。
 * 先頭から順に処理するので、続きを読み込んでも表示中のカードの列は変わらない。
 * （CSS の columns は縦方向に並ぶため、新着順が崩れるので使わない）
 */
export function distributeToColumns<T>(items: readonly T[], columnCount: number, getHeight: (item: T) => number): T[][] {
  const count = Math.max(1, Math.floor(columnCount));
  const columns: T[][] = Array.from({ length: count }, () => []);
  const heights = new Array<number>(count).fill(0);
  for (const item of items) {
    let target = 0;
    for (let i = 1; i < count; i++) if (heights[i] < heights[target]) target = i;
    columns[target].push(item);
    heights[target] += Math.max(0, getHeight(item));
  }
  return columns;
}

/** 画面幅から列数を決める（スマホ2 / タブレット3 / PC4） */
export function columnCountForWidth(width: number): number {
  if (width < 640) return 2;
  if (width < 1024) return 3;
  return 4;
}

/** 縦横比（高さ / 幅）。不正な値は正方形、極端に細長い画像は範囲内に収める */
export function aspectRatio(width: number | null | undefined, height: number | null | undefined): number {
  if (!width || !height || width <= 0 || height <= 0) return 1;
  return Math.min(1.8, Math.max(0.56, height / width));
}
