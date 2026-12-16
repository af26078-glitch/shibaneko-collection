import { describe, expect, it } from 'vitest';
import { CAMPUS_AREAS } from '../../areas';
import { mockApi } from './index';

describe('mockApi', () => {
  it('猫は「トラ」の1匹で、名前以外は空', async () => {
    const cats = await mockApi.listCats();
    expect(cats).toHaveLength(1);
    expect(cats[0]).toMatchObject({
      name: 'トラ',
      description: null,
      features: null,
      personality: null,
      mainImageUrl: null,
      firstRecordedOn: null,
    });
  });

  it('新着順・猫/未分類の絞り込み・続きの取得', async () => {
    const first = await mockApi.listPosts({ limit: 10 });
    expect(first.items).toHaveLength(10);
    expect(first.nextCursor).not.toBeNull();
    for (let i = 1; i < first.items.length; i++) {
      expect(first.items[i - 1].createdAt >= first.items[i].createdAt).toBe(true);
    }
    const second = await mockApi.listPosts({ limit: 10, cursor: first.nextCursor });
    const ids = new Set(first.items.map((p) => p.id));
    expect(second.items.some((p) => ids.has(p.id))).toBe(false);

    const unc = await mockApi.listPosts({ cat: 'uncategorized', limit: 100 });
    expect(unc.items.length).toBeGreaterThan(0);
    expect(unc.items.every((p) => p.catId === null)).toBe(true);
  });

  it('人気順はいいね数の多い順', async () => {
    const { items } = await mockApi.listPosts({ sort: 'popular', limit: 100 });
    for (let i = 1; i < items.length; i++) expect(items[i - 1].likeCount >= items[i].likeCount).toBe(true);
  });

  it('いいねは押すたびに切り替わり、重複しない', async () => {
    const { items } = await mockApi.listPosts({ limit: 1 });
    const p = items[0];
    const a = await mockApi.toggleLike(p.id);
    const b = await mockApi.toggleLike(p.id);
    expect(a.liked).toBe(!b.liked);
    expect(b.likeCount).toBe(p.likeCount);
  });

  it('他人の投稿は削除できない', async () => {
    const { items } = await mockApi.listPosts({ limit: 100 });
    const other = items.find((p) => p.userId !== 'user-me')!;
    await expect(mockApi.deletePost(other.id)).rejects.toThrow('自分の投稿だけ削除できます。');
  });

  it('エリアの枚数・最新の投稿日時が、そのエリアの写真一覧と一致する（投稿直後から載る）', async () => {
    const summary = await mockApi.summarizeAreas();
    for (const area of CAMPUS_AREAS) {
      const listed = await mockApi.listPosts({ area: area.id, limit: 100 });
      expect(listed.items.length).toBe(summary[area.id]?.count ?? 0);
      expect(listed.items.every((p) => p.areaId === area.id)).toBe(true);
      expect(summary[area.id]?.latestAt ?? null).toBe(listed.items[0]?.createdAt ?? null);
    }
  });

  it('通知は新しい順で、既読にすると未読が0になる', async () => {
    const list = await mockApi.listNotifications();
    expect(list.length).toBeGreaterThan(0);
    for (let i = 1; i < list.length; i++) expect(list[i - 1].createdAt >= list[i].createdAt).toBe(true);
    await mockApi.markNotificationsRead();
    expect(await mockApi.countUnreadNotifications()).toBe(0);
  });

  it('空のコメントは送れない', async () => {
    const { items } = await mockApi.listPosts({ limit: 1 });
    await expect(mockApi.addComment(items[0].id, '   ')).rejects.toThrow();
  });
});
