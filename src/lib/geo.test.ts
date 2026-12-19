import { describe, expect, it } from 'vitest';
import type { Sighting } from './api/types';
import { MAP_SIZE } from './areas';
import { distanceMeters, findNearby, formatDistance, isOnCampus, nearbyMessage, toCampusMap } from './geo';

const me = { latitude: 35.9518, longitude: 139.6548 };
const NOW = new Date('2026-12-19T12:00:00Z');
/** 現在地から北へ meters、minutes 分前の投稿 */
const sighting = (postId: string, meters: number, minutes: number, userId = 'other'): Sighting => ({
  postId,
  userId,
  catName: 'トラ',
  latitude: me.latitude + meters / 111_195,
  longitude: me.longitude,
  createdAt: new Date(NOW.getTime() - minutes * 60_000).toISOString(),
});
const find = (sightings: Sighting[], radius = 300, notified: string[] = []) =>
  findNearby({ position: me, sightings, radius, myId: 'me', notified: new Set(notified), now: NOW }).map((h) => h.sighting.postId);

describe('距離の計算', () => {
  it('緯度1度は約111km。東西も正しく測れる', () => {
    expect(distanceMeters({ latitude: 35, longitude: 139 }, { latitude: 36, longitude: 139 })).toBeCloseTo(111_195, -1);
    // 北緯60度では、経度1度の長さが赤道の約半分になる
    const d = distanceMeters({ latitude: 60, longitude: 139 }, { latitude: 60, longitude: 140 });
    expect(d / 111_195).toBeCloseTo(0.5, 2);
    expect(distanceMeters(me, me)).toBe(0);
  });

  it('距離の表示は10m単位', () => {
    expect(formatDistance(203)).toBe('約200m');
    expect(formatDistance(2)).toBe('約10m');
    expect(formatDistance(1240)).toBe('約1.2km');
  });
});

describe('近くの目撃投稿', () => {
  it('300m以内だけを、近い順に返す', () => {
    expect(find([sighting('far', 301, 5), sighting('mid', 299, 5), sighting('near', 50, 5)])).toEqual(['near', 'mid']);
  });

  it('範囲を100m・500mに変えられる', () => {
    const list = [sighting('a', 90, 5), sighting('b', 250, 5), sighting('c', 480, 5)];
    expect(find(list, 100)).toEqual(['a']);
    expect(find(list, 500)).toEqual(['a', 'b', 'c']);
  });

  it('1時間より前の投稿（24時間前も）は知らせない', () => {
    expect(find([sighting('ok', 50, 59), sighting('old', 50, 61), sighting('day', 50, 24 * 60)])).toEqual(['ok']);
  });

  it('自分の投稿と、もう知らせた投稿は除く', () => {
    expect(find([sighting('mine', 50, 5, 'me'), sighting('done', 50, 5), sighting('new', 50, 5)], 300, ['done'])).toEqual(['new']);
  });

  it('文面に距離を入れる', () => {
    const hits = findNearby({ position: me, sightings: [sighting('a', 200, 5)], radius: 300, myId: 'me', notified: new Set(), now: NOW });
    expect(nearbyMessage(hits).body).toBe('現在地から約200mの場所で芝猫が目撃されました。マップで確認してみましょう！');
  });
});

describe('地図の絵への変換', () => {
  it('図書館と生協・食堂棟が、絵の建物の上に来る', () => {
    const library = toCampusMap({ latitude: 35.95299, longitude: 139.6542 })!;
    expect(Math.hypot(library.x - 617, library.y - 622)).toBeLessThan(20);
    const coop = toCampusMap({ latitude: 35.949898, longitude: 139.653946 })!;
    expect(Math.hypot(coop.x - 1122, coop.y - 520)).toBeLessThan(20);
  });

  it('キャンパスの外は null', () => {
    const omiya = { latitude: 35.906295, longitude: 139.623999 };
    expect(isOnCampus(omiya)).toBe(false);
    expect(toCampusMap(omiya)).toBeNull();
    const p = toCampusMap(me)!;
    expect(p.x > 0 && p.x < MAP_SIZE.width && p.y > 0 && p.y < MAP_SIZE.height).toBe(true);
  });
});
