import { describe, expect, it } from 'vitest';
import { CAMPUS_AREAS, findArea } from './areas';
import { pickForDate } from './daily';
import { formatDate, formatRelativeTime, todayISODate } from './format';
import { fitWithin } from './image';
import { aspectRatio, columnCountForWidth, distributeToColumns } from './masonry';
import { validateComment, validateImageFile, validateTakenOn, validateUsername } from './validation';

describe('distributeToColumns', () => {
  it('一番短い列に順番に入れる', () => {
    const items = [
      { id: 'a', h: 3 },
      { id: 'b', h: 1 },
      { id: 'c', h: 1 },
      { id: 'd', h: 1 },
    ];
    expect(distributeToColumns(items, 2, (i) => i.h).map((c) => c.map((i) => i.id))).toEqual([['a'], ['b', 'c', 'd']]);
  });

  it('続きを追加しても既存アイテムの列は変わらない', () => {
    const items = Array.from({ length: 30 }, (_, i) => ({ id: i, h: ((i * 7) % 5) + 1 }));
    const before = distributeToColumns(items.slice(0, 20), 3, (i) => i.h);
    const after = distributeToColumns(items, 3, (i) => i.h);
    before.forEach((col, idx) => expect(after[idx].slice(0, col.length)).toEqual(col));
  });

  it('列数と縦横比', () => {
    expect(columnCountForWidth(375)).toBe(2);
    expect(columnCountForWidth(800)).toBe(3);
    expect(columnCountForWidth(1440)).toBe(4);
    expect(aspectRatio(1000, 750)).toBe(0.75);
    expect(aspectRatio(0, 100)).toBe(1);
  });
});

describe('fitWithin（画像の縮小サイズ）', () => {
  it('長辺2000pxを超えるときだけ縮める', () => {
    expect(fitWithin(4000, 3000)).toEqual({ width: 2000, height: 1500 });
    expect(fitWithin(3000, 6000)).toEqual({ width: 1000, height: 2000 });
    expect(fitWithin(1200, 800)).toEqual({ width: 1200, height: 800 });
  });
});

describe('validation', () => {
  it('画像の形式とサイズ', () => {
    expect(validateImageFile({ type: 'image/webp', size: 100 })).toBeNull();
    expect(validateImageFile({ type: 'image/heic', size: 100 })).not.toBeNull();
    expect(validateImageFile({ type: 'image/jpeg', size: 10 * 1024 * 1024 + 1 })).not.toBeNull();
  });

  it('撮影日は空か過去の日付', () => {
    const now = new Date(2026, 10, 30);
    expect(validateTakenOn('', now)).toBeNull();
    expect(validateTakenOn('2026-11-30', now)).toBeNull();
    expect(validateTakenOn('2026-12-01', now)).not.toBeNull();
    expect(validateTakenOn('2026/11/01', now)).not.toBeNull();
  });

  it('コメントは空白だけ不可・500文字まで', () => {
    expect(validateComment('  ')).not.toBeNull();
    expect(validateComment('あ'.repeat(500))).toBeNull();
    expect(validateComment('あ'.repeat(501))).not.toBeNull();
  });

  it('ユーザー名', () => {
    expect(validateUsername('ab')).not.toBeNull();
    expect(validateUsername('neko_fan.01')).toBeNull();
    expect(validateUsername('ねこ')).not.toBeNull();
  });
});

describe('format', () => {
  it('日付だけの文字列をローカル日付として表示する', () => {
    expect(formatDate('2026-04-01')).toBe('2026年4月1日');
    expect(todayISODate(new Date(2026, 0, 5))).toBe('2026-01-05');
  });

  it('相対時間', () => {
    const now = new Date('2026-11-30T12:00:00');
    expect(formatRelativeTime('2026-11-30T11:59:30', now)).toBe('たった今');
    expect(formatRelativeTime('2026-11-30T09:00:00', now)).toBe('3時間前');
    expect(formatRelativeTime('2026-11-01T09:00:00', now)).toBe('11月1日');
  });
});

describe('areas（芝猫マップのエリア）', () => {
  it('バス乗り場を含む7エリアがあり、id で探せる', () => {
    expect(CAMPUS_AREAS.map((a) => a.code)).toEqual(['A', 'B', 'C', 'D', 'E', 'F', 'G']);
    expect(findArea('area-f')?.name).toContain('スクールバス');
    expect(findArea('nope')).toBeNull();
  });
});

describe('pickForDate（今日の芝猫）', () => {
  it('同じ日は同じものを選び、空なら null', () => {
    const items = ['a', 'b', 'c'];
    const d = new Date(2026, 10, 30);
    expect(pickForDate(items, d)).toBe(pickForDate(items, new Date(2026, 10, 30, 23)));
    expect(pickForDate([], d)).toBeNull();
  });
});
