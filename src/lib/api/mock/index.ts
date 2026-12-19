/**
 * 仮データ API（プロトタイプ用）。データはこの端末の localStorage に保存し、再読み込みしても残る。
 * ログイン中のユーザーは常にサンプルの「sample_me」として扱う（認証は Phase 2）。
 */
import { findArea } from '../../areas';
import type { AreaSummary } from '../../areas';
import { DEFAULT_NEARBY_RADIUS, SIGHTING_MAX_AGE_MS } from '../../geo';
import type { LatLng } from '../../geo';
import { AppError } from '../../errors';
import { validateCaption, validateComment, validateTakenOn, validateUsername, validateBio } from '../../validation';
import { PAGE_SIZE } from '../types';
import type { AppNotification, Comment, DataApi, NearbySettings, NotificationType, Post, Profile } from '../types';
import { deliverPush, loadPushSettings, savePushSettings } from '../../push';
import { buildMockData } from './data';
import { blobToDataUrl, clearSnapshot, loadSnapshot, saveSnapshot } from './storage';

type Db = ReturnType<typeof buildMockData>;
/** 仮データだけで使う、近くの猫のお知らせの保存内容 */
interface NearbyData {
  locations: Record<string, LatLng>;
  settings: NearbySettings;
  notified: string[];
}
type Snapshot = Db & { likes: string[]; favorites: string[]; nearby?: NearbyData };

const db: Db = buildMockData();
const saved = loadSnapshot<Snapshot>();
const likes = new Set(saved?.likes ?? db.posts.filter((p) => p.likedByMe).map((p) => p.id));
const favorites = new Set(saved?.favorites ?? db.posts.filter((p) => p.favoritedByMe).map((p) => p.id));
const nearby: NearbyData = saved?.nearby ?? {
  locations: {},
  settings: { locationEnabled: false, nearbyEnabled: false, radius: DEFAULT_NEARBY_RADIUS },
  notified: [],
};
if (saved) {
  // 猫・称号の定義・企画はコード側を正とし、利用者が変えたデータだけを戻す
  db.posts = saved.posts;
  db.comments = saved.comments;
  db.me = saved.me;
  db.profiles = saved.profiles;
  db.userBadges = saved.userBadges;
  db.notifications = saved.notifications;
}

/** 変更を保存する。保存できなかったら false（容量不足など） */
function persist(): boolean {
  return saveSnapshot({ ...db, likes: [...likes], favorites: [...favorites], nearby });
}

/** この端末に保存したプロトタイプのデータを消し、最初の状態に戻す */
export function resetPrototypeData(): void {
  clearSnapshot();
}

const STORAGE_FULL = 'この端末の保存容量がいっぱいのため保存できませんでした。自分の投稿を削除するか、マイページの「データをリセット」を試してください。';

export const mockCurrentUser = (): Profile => ({ ...db.me });

const wait = (ms = 300) => new Promise((r) => setTimeout(r, ms + Math.random() * 200));
const clone = <T,>(v: T): T => ({ ...v });

/** 画面に返す形にする（自分がいいね・お気に入りしたかを付ける） */
function withMine(p: Post): Post {
  return {
    ...p,
    likedByMe: likes.has(p.id),
    favoritedByMe: favorites.has(p.id),
  };
}

const byNewest = (a: Post, b: Post) => (a.createdAt === b.createdAt ? (a.id < b.id ? 1 : -1) : a.createdAt < b.createdAt ? 1 : -1);
const byPopular = (a: Post, b: Post) => b.likeCount - a.likeCount || byNewest(a, b);

export const mockApi: DataApi = {
  async listCats() {
    await wait(200);
    return db.cats.filter((c) => c.isActive).map(clone);
  },

  async getCat(id) {
    await wait(200);
    const c = db.cats.find((x) => x.id === id && x.isActive);
    return c ? clone(c) : null;
  },

  async listPosts({ cat = null, sort = 'new', userId, likedBy, favoritedBy, area, createdBefore, cursor, limit = PAGE_SIZE }) {
    await wait();
    let list = db.posts.slice();
    if (area) list = list.filter((p) => p.areaId === area);
    if (cat === 'uncategorized') list = list.filter((p) => p.catId === null);
    else if (cat) list = list.filter((p) => p.catId === cat);
    if (userId) list = list.filter((p) => p.userId === userId);
    if (likedBy) list = list.filter((p) => likes.has(p.id));
    if (favoritedBy) list = list.filter((p) => favorites.has(p.id));
    if (createdBefore) list = list.filter((p) => p.createdAt < createdBefore);
    list.sort(sort === 'popular' ? byPopular : byNewest);
    const offset = cursor ? Number(cursor) : 0;
    const items = list.slice(offset, offset + limit).map(withMine);
    const next = offset + limit;
    return { items, nextCursor: next < list.length ? String(next) : null };
  },

  async getPost(id) {
    await wait(200);
    const p = db.posts.find((x) => x.id === id);
    return p ? withMine(p) : null;
  },

  async summarizeAreas() {
    await wait(200);
    const result: Record<string, AreaSummary> = {};
    for (const p of db.posts) {
      if (!p.areaId) continue;
      const s = (result[p.areaId] ??= { count: 0, latestAt: null });
      s.count++;
      if (!s.latestAt || p.createdAt > s.latestAt) s.latestAt = p.createdAt;
    }
    return result;
  },

  async createPost({ image, width, height, catId, caption, takenOn, areaId, location }) {
    const err = validateCaption(caption) ?? validateTakenOn(takenOn ?? '');
    if (err) throw new AppError(err);
    if (areaId && !findArea(areaId)) throw new AppError('選んだエリアが見つかりませんでした。');
    await wait(900);
    const cat = catId ? db.cats.find((c) => c.id === catId) : null;
    if (catId && !cat) throw new AppError('選んだ猫が見つかりませんでした。');
    const now = new Date().toISOString();
    const post: Post = {
      id: `sample-new-${Date.now()}`,
      userId: db.me.id,
      author: { id: db.me.id, username: db.me.username, avatarUrl: db.me.avatarUrl },
      catId: cat ? cat.id : null,
      cat: cat ? { id: cat.id, name: cat.name } : null,
      // 再読み込み後も表示できるよう、画像は data URL にして保存する
      imageUrl: await blobToDataUrl(image),
      imageWidth: width,
      imageHeight: height,
      caption: caption.trim(),
      takenOn: takenOn || null,
      areaId: areaId || null,
      createdAt: now,
      updatedAt: now,
      likeCount: 0,
      commentCount: 0,
      likedByMe: false,
      favoritedByMe: false,
      // 自分で投稿した写真はサンプルではないので「サンプル」と表示しない
      isSample: false,
    };
    db.posts.unshift(post);
    if (location) nearby.locations[post.id] = location;
    const firstBadge = !db.userBadges.some((b) => b.userId === db.me.id && b.badgeId === 'b-first-post');
    if (firstBadge) {
      db.userBadges.push({ userId: db.me.id, badgeId: 'b-first-post', acquiredAt: now });
      db.notifications.unshift({
        id: `n-badge-first-${Date.now()}`,
        type: 'badge',
        actor: null,
        post: null,
        text: 'はじめての投稿',
        createdAt: now,
        read: false,
        isSample: false,
      });
    }
    if (!persist()) {
      // 保存できなかったら、追加した内容を取り消して知らせる
      db.posts.shift();
      delete nearby.locations[post.id];
      if (firstBadge) {
        db.userBadges.pop();
        db.notifications.shift();
      }
      throw new AppError(STORAGE_FULL);
    }
    // 称号の通知はプッシュ通知でも届ける（Phase 2 ではサーバーが送る）
    if (firstBadge) void deliverPush(clone(db.notifications[0]));
    return withMine(post);
  },

  async deletePost(id) {
    await wait();
    const i = db.posts.findIndex((p) => p.id === id);
    if (i < 0) return;
    if (db.posts[i].userId !== db.me.id) throw new AppError('自分の投稿だけ削除できます。');
    db.posts.splice(i, 1);
    db.comments = db.comments.filter((c) => c.postId !== id);
    likes.delete(id);
    favorites.delete(id);
    delete nearby.locations[id];
    persist();
  },

  async toggleLike(postId) {
    await wait(150);
    const p = db.posts.find((x) => x.id === postId);
    if (!p) throw new AppError('写真が見つかりませんでした。');
    if (likes.has(postId)) {
      likes.delete(postId);
      p.likeCount--;
    } else {
      likes.add(postId);
      p.likeCount++;
    }
    persist();
    return { liked: likes.has(postId), likeCount: p.likeCount };
  },

  async toggleFavorite(postId) {
    await wait(150);
    if (!db.posts.some((x) => x.id === postId)) throw new AppError('写真が見つかりませんでした。');
    if (favorites.has(postId)) favorites.delete(postId);
    else favorites.add(postId);
    persist();
    return { favorited: favorites.has(postId) };
  },

  async listComments(postId) {
    await wait(200);
    return db.comments
      .filter((c) => c.postId === postId)
      .sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1))
      .map(clone);
  },

  async addComment(postId, content) {
    const err = validateComment(content);
    if (err) throw new AppError(err);
    await wait(300);
    const p = db.posts.find((x) => x.id === postId);
    if (!p) throw new AppError('写真が見つかりませんでした。');
    const c: Comment = {
      id: `sample-c-new-${Date.now()}`,
      postId,
      userId: db.me.id,
      author: { id: db.me.id, username: db.me.username, avatarUrl: db.me.avatarUrl },
      content: content.trim(),
      createdAt: new Date().toISOString(),
    };
    db.comments.push(c);
    p.commentCount++;
    persist();
    return clone(c);
  },

  async deleteComment(commentId) {
    await wait(200);
    const c = db.comments.find((x) => x.id === commentId);
    if (!c) return;
    const post = db.posts.find((p) => p.id === c.postId);
    // コメントした本人か、その写真の投稿者（不適切なコメントの管理）だけ削除できる
    if (c.userId !== db.me.id && post?.userId !== db.me.id) throw new AppError('このコメントは削除できません。');
    db.comments = db.comments.filter((x) => x.id !== commentId);
    if (post) post.commentCount--;
    persist();
  },

  async report() {
    await wait(400);
  },

  async getProfileByUsername(username) {
    await wait(200);
    const p = db.profiles.find((x) => x.username === username);
    return p ? clone(p) : null;
  },

  async countPostsByUser(userId) {
    return db.posts.filter((p) => p.userId === userId).length;
  },

  async countLikesReceived(userId) {
    return db.posts.filter((p) => p.userId === userId).reduce((sum, p) => sum + p.likeCount, 0);
  },

  async updateProfile({ username, bio, avatar }) {
    const err = validateUsername(username) ?? validateBio(bio);
    if (err) throw new AppError(err);
    await wait(500);
    const name = username.trim();
    if (db.profiles.some((p) => p.username === name && p.id !== db.me.id)) {
      throw new AppError('このユーザー名はすでに使われています。');
    }
    const before = { ...db.me };
    db.me.username = name;
    db.me.bio = bio.trim();
    if (avatar) db.me.avatarUrl = await blobToDataUrl(avatar);
    const prof = db.profiles.find((p) => p.id === db.me.id)!;
    Object.assign(prof, db.me);
    const summary = { id: db.me.id, username: db.me.username, avatarUrl: db.me.avatarUrl };
    for (const p of db.posts) if (p.userId === db.me.id) p.author = summary;
    for (const c of db.comments) if (c.userId === db.me.id) c.author = summary;
    if (!persist()) {
      // 保存できなかったら元に戻す
      Object.assign(db.me, before);
      Object.assign(prof, before);
      const old = { id: before.id, username: before.username, avatarUrl: before.avatarUrl };
      for (const p of db.posts) if (p.userId === db.me.id) p.author = old;
      for (const c of db.comments) if (c.userId === db.me.id) c.author = old;
      throw new AppError(STORAGE_FULL);
    }
    return clone(db.me);
  },

  async listBadges() {
    return db.badges.map(clone);
  },

  async listUserBadges(userId) {
    await wait(150);
    return db.userBadges
      .filter((b) => b.userId === userId)
      .map((b) => ({ badge: clone(db.badges.find((x) => x.id === b.badgeId)!), acquiredAt: b.acquiredAt }));
  },

  async listNotifications() {
    await wait(250);
    // 削除された写真の通知は出さない
    return db.notifications.filter((n) => !n.post || db.posts.some((p) => p.id === n.post!.id)).map(clone);
  },

  async countUnreadNotifications() {
    await wait(100);
    return db.notifications.filter((n) => !n.read && (!n.post || db.posts.some((p) => p.id === n.post!.id))).length;
  },

  async markNotificationsRead() {
    await wait(100);
    for (const n of db.notifications) n.read = true;
    persist();
  },

  async sendTestNotification(type: NotificationType) {
    await wait(200);
    // テスト用の送り主・写真・企画は、仮データの中から選ぶ（サンプルとして表示する）
    const actor = db.profiles.find((p) => p.id !== db.me.id) ?? null;
    const myPost = db.posts.find((p) => p.userId === db.me.id) ?? db.posts[0] ?? null;
    const contest = db.contests[0];
    const texts: Record<NotificationType, string> = {
      comment: 'テスト通知です。かわいい写真ですね！',
      like: '',
      contest: contest?.title ?? '今週の芝猫ベストショット',
      badge: 'テストの称号',
    };
    const withPost = type === 'comment' || type === 'like';
    const n: AppNotification = {
      id: `n-test-${type}-${Date.now()}`,
      type,
      actor: withPost && actor ? { id: actor.id, username: actor.username, avatarUrl: actor.avatarUrl } : null,
      post:
        withPost && myPost
          ? { id: myPost.id, imageUrl: myPost.imageUrl, imageWidth: myPost.imageWidth, imageHeight: myPost.imageHeight, isSample: myPost.isSample }
          : null,
      text: texts[type],
      createdAt: new Date().toISOString(),
      read: false,
      isSample: true,
    };
    db.notifications.unshift(n);
    if (!persist()) {
      db.notifications.shift();
      throw new AppError(STORAGE_FULL);
    }
    void deliverPush(clone(n));
    return clone(n);
  },

  // 仮データでは管理者の機能は使わない（Supabase 版だけ）
  async isAdmin() {
    return false;
  },
  async adminListReports() {
    return [];
  },
  async adminUpdateReport() {
    throw new AppError('プロトタイプ（仮データ）では使えません。');
  },
  async adminListCats() {
    return [];
  },
  async adminSaveCat() {
    throw new AppError('プロトタイプ（仮データ）では使えません。');
  },

  // 仮データでは、サーバーからのプッシュ通知はない（アプリを開いているあいだ、この端末で出す）
  serverPush: false,
  async getPushPublicKey() {
    return null;
  },
  async savePushSubscription() {},
  async deletePushSubscription() {},
  async getNotificationPreferences() {
    return loadPushSettings();
  },
  async updateNotificationPreferences(prefs) {
    savePushSettings(prefs);
  },

  async listRecentSightings() {
    await wait(100);
    const since = Date.now() - SIGHTING_MAX_AGE_MS;
    return db.posts
      .filter((p) => nearby.locations[p.id] && new Date(p.createdAt).getTime() > since)
      .map((p) => ({ postId: p.id, userId: p.userId, catName: p.cat?.name ?? null, createdAt: p.createdAt, ...nearby.locations[p.id] }));
  },
  async getNearbySettings() {
    return { ...nearby.settings };
  },
  async updateNearbySettings(settings) {
    nearby.settings = { ...settings };
    persist();
  },
  async claimNearbyNotification(postId) {
    if (nearby.notified.includes(postId)) return false;
    nearby.notified.push(postId);
    persist();
    return true;
  },

  async listContests() {
    await wait(200);
    return db.contests.map(clone);
  },

  async listJoinedContests() {
    await wait(150);
    return [];
  },
};
