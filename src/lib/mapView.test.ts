import { describe, expect, it } from 'vitest';
import { CAMPUS_AREAS, MAP_SIZE } from './areas';
import { formatDateTime } from './format';
import {
  MARKER_HEIGHT,
  MARKER_WIDTH,
  MAX_SCALE,
  centerOn,
  clampView,
  clusterAreas,
  initialView,
  minScale,
  pawRecency,
  pawSteps,
  splitScale,
  toFrame,
  zoomAt,
} from './mapView';

const phone = { width: 375, height: 300 };
const pc = { width: 638, height: 478 };

describe('mapView（地図の拡大・縮小）', () => {
  it('最初の表示にすべてのエリアが入り、全体表示より大きい', () => {
    for (const frame of [phone, pc]) {
      const v = initialView(frame);
      expect(v.scale).toBeGreaterThan(minScale(frame));
      for (const [x, y] of CAMPUS_AREAS.flatMap((a) => a.points)) {
        const p = toFrame(v, { x, y });
        expect(p.x).toBeGreaterThanOrEqual(0);
        expect(p.x).toBeLessThanOrEqual(frame.width);
        expect(p.y).toBeGreaterThanOrEqual(0);
        expect(p.y).toBeLessThanOrEqual(frame.height);
      }
    }
  });

  it('拡大しても、カーソルの下の場所が動かない', () => {
    const v = centerOn({ x: 800, y: 500 }, 0.8, phone);
    const at = { x: 120, y: 200 };
    const onMap = { x: (at.x - v.x) / v.scale, y: (at.y - v.y) / v.scale };
    const after = toFrame(zoomAt(v, at, 1.2, phone), onMap);
    expect(after.x).toBeCloseTo(at.x);
    expect(after.y).toBeCloseTo(at.y);
  });

  it('倍率は範囲内で、地図の外まで動かせない', () => {
    expect(zoomAt(initialView(phone), { x: 0, y: 0 }, 99, phone).scale).toBe(MAX_SCALE);
    expect(zoomAt(initialView(phone), { x: 0, y: 0 }, 0.01, phone).scale).toBe(minScale(phone));
    expect(clampView({ scale: 1, x: 500, y: 500 }, phone)).toEqual({ scale: 1, x: 0, y: 0 });
    expect(clampView({ scale: 1, x: -9999, y: -9999 }, phone)).toEqual({
      scale: 1,
      x: phone.width - MAP_SIZE.width,
      y: phone.height - MAP_SIZE.height,
    });
  });
});

describe('clusterAreas（マーカーのまとめ）', () => {
  it('どの倍率でも、マーカーは重ならず、エリアは1つも欠けない', () => {
    for (let scale = 0.15; scale <= MAX_SCALE; scale += 0.05) {
      const cs = clusterAreas(CAMPUS_AREAS, scale);
      expect(cs.flatMap((c) => c.areas.map((a) => a.id)).sort()).toEqual(CAMPUS_AREAS.map((a) => a.id).sort());
      cs.forEach((a, i) =>
        cs.slice(i + 1).forEach((b) => {
          const apartX = Math.abs(a.x - b.x) * scale >= MARKER_WIDTH;
          expect(apartX || Math.abs(a.y - b.y) * scale >= MARKER_HEIGHT).toBe(true);
        }),
      );
    }
  });

  it('まとまったマーカーは、押したときの倍率で分かれる', () => {
    const cluster = clusterAreas(CAMPUS_AREAS, 0.25).find((c) => c.areas.length > 1)!;
    expect(cluster.areas.map((a) => a.code)).toEqual(['A', 'B']);
    expect(clusterAreas(cluster.areas, splitScale(cluster))).toHaveLength(2);
  });
});

describe('足あとピン', () => {
  it('新しさは、今日・1〜3日前・4日以上前の3段階', () => {
    const now = new Date('2026-12-19T12:00:00');
    expect(pawRecency('2026-12-19T09:00:00', now)).toBe('today');
    expect(pawRecency('2026-12-18T11:00:00', now)).toBe('recent');
    expect(pawRecency('2026-12-15T13:00:00', now)).toBe('recent');
    expect(pawRecency('2026-12-15T11:00:00', now)).toBe('old');
  });

  it('足あとの数は、写真の枚数で1〜3歩', () => {
    expect([1, 2, 3, 4, 20].map(pawSteps)).toEqual([1, 1, 2, 3, 3]);
  });
});

describe('formatDateTime', () => {
  it('今年は年を省く', () => {
    const now = new Date(2026, 11, 19);
    expect(formatDateTime('2026-12-19T14:05:00', now)).toBe('12月19日 14:05');
    expect(formatDateTime('2025-12-19T09:30:00', now)).toBe('2025年12月19日 9:30');
  });
});
