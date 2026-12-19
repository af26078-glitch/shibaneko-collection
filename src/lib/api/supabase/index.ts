/**
 * Supabase 版のデータ API（DataApi）。画面からは mock と同じ形で使う。
 * 権限の確認は DB 側（RLS・トリガー）で行い、ここでは同じ入力チェックを先にしておく（すぐ分かるように）。
 */
import type { PostgrestError } from '@supabase/supabase-js';
import type { AreaSummary } from '../../areas';
import { AppError } from '../../errors';
import { DEFAULT_NEARBY_RADIUS, NEARBY_RADII } from '../../geo';
import { announceServerNotification, pushRegistration } from '../../push';
import { validateBio, validateCaption, validateComment, validateTakenOn, validateUsername } from '../../validation';
import { PAGE_SIZE } from '../types';
import type {
  AdminReport,
  AppNotification,
  Badge,
  Cat,
  Comment,
  ContestSummary,
  DataApi,
  NotificationPreferences,
  NotificationType,
  Post,
  Profile,
  ProfileSummary,
} from '../types';
import { functionsUrl, supabase } from './client';

// ---- エラー ----

/** DB からのエラーを、画面に出せる日本語にする */
function fail(error: PostgrestError | { message: string; code?: string } | null, fallback = 'うまく処理できませんでした。時間をおいてもう一度お試しください。'): never {
  if (error?.code === 'P0001' && error.message) throw new AppError(error.message); // トリガーの日本語メッセージ
  if (error?.code === '23505') throw new AppError('すでに登録されています。');
  if (error?.code === '42501' || /row-level security/i.test(error?.message ?? '')) throw new AppError('この操作をする権限がありません。');
  if (error) console.error(error);
  throw new AppError(fallback);
}

async function myId(): Promise<string> {
  const { data } = await supabase().auth.getSession();
  const id = data.session?.user.id;
  if (!id) throw new AppError('ログインしてください。');
  return id;
}

// ---- 行 → 画面で使う形 ----

const publicUrl = (bucket: string, path: string) => supabase().storage.from(bucket).getPublicUrl(path).data.publicUrl;

interface FeedRow {
  id: string;
  user_id: string;
  cat_id: string | null;
  image_path: string;
  image_width: number;
  image_height: number;
  caption: string;
  taken_on: string | null;
  area_id: string | null;
  created_at: string;
  updated_at: string;
  author_username: string;
  author_avatar_url: string | null;
  cat_name: string | null;
  like_count: number;
  comment_count: number;
  liked_by_me: boolean;
  favorited_by_me: boolean;
}

function toPost(r: FeedRow): Post {
  return {
    id: r.id,
    userId: r.user_id,
    author: { id: r.user_id, username: r.author_username, avatarUrl: r.author_avatar_url },
    catId: r.cat_id,
    cat: r.cat_id && r.cat_name ? { id: r.cat_id, name: r.cat_name } : null,
    imageUrl: publicUrl('post-images', r.image_path),
    imageWidth: r.image_width,
    imageHeight: r.image_height,
    caption: r.caption,
    takenOn: r.taken_on,
    areaId: r.area_id,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    likeCount: r.like_count,
    commentCount: r.comment_count,
    likedByMe: r.liked_by_me,
    favoritedByMe: r.favorited_by_me,
    isSample: false,
  };
}

interface CatRow {
  id: string;
  name: string;
  description: string | null;
  features: string | null;
  personality: string | null;
  main_image_url: string | null;
  first_recorded_on: string | null;
  is_active: boolean;
  created_at: string;
}
const toCat = (r: CatRow): Cat => ({
  id: r.id,
  name: r.name,
  description: r.description,
  features: r.features,
  personality: r.personality,
  mainImageUrl: r.main_image_url,
  firstRecordedOn: r.first_recorded_on,
  isActive: r.is_active,
  createdAt: r.created_at,
});

interface ProfileRow {
  id: string;
  username: string;
  avatar_url: string | null;
  bio: string;
  created_at: string;
}
const toProfile = (r: ProfileRow): Profile => ({ id: r.id, username: r.username, avatarUrl: r.avatar_url, bio: r.bio, createdAt: r.created_at });
const toSummary = (r: Pick<ProfileRow, 'id' | 'username' | 'avatar_url'>): ProfileSummary => ({ id: r.id, username: r.username, avatarUrl: r.avatar_url });

interface CommentRow {
  id: string;
  post_id: string;
  user_id: string;
  content: string;
  created_at: string;
  author: Pick<ProfileRow, 'id' | 'username' | 'avatar_url'>;
}
const COMMENT_SELECT = 'id, post_id, user_id, content, created_at, author:profiles!comments_user_id_fkey(id, username, avatar_url)';
const toComment = (r: CommentRow): Comment => ({
  id: r.id,
  postId: r.post_id,
  userId: r.user_id,
  author: toSummary(r.author),
  content: r.content,
  createdAt: r.created_at,
});

interface NotificationRow {
  id: string;
  type: NotificationType;
  text: string;
  read: boolean;
  is_test: boolean;
  created_at: string;
  actor: Pick<ProfileRow, 'id' | 'username' | 'avatar_url'> | null;
  post: { id: string; image_path: string; image_width: number; image_height: number } | null;
}
const NOTIFICATION_SELECT =
  'id, type, text, read, is_test, created_at, actor:profiles!notifications_actor_id_fkey(id, username, avatar_url), post:posts(id, image_path, image_width, image_height)';
const toNotification = (r: NotificationRow): AppNotification => ({
  id: r.id,
  type: r.type,
  actor: r.actor ? toSummary(r.actor) : null,
  post: r.post
    ? { id: r.post.id, imageUrl: publicUrl('post-images', r.post.image_path), imageWidth: r.post.image_width, imageHeight: r.post.image_height, isSample: false }
    : null,
  text: r.text,
  createdAt: r.created_at,
  read: r.read,
  // テスト通知は「サンプル」と同じ扱いで印を付ける
  isSample: r.is_test,
});

interface ContestRow {
  id: string;
  title: string;
  description: string;
  starts_at: string;
  ends_at: string;
  status: ContestSummary['status'];
}
const toContest = (r: ContestRow): ContestSummary => ({
  id: r.id,
  title: r.title,
  description: r.description,
  startsAt: r.starts_at,
  endsAt: r.ends_at,
  status: r.status,
  isSample: false,
});

/** 画像の拡張子 */
const extOf = (blob: Blob) => (blob.type === 'image/png' ? 'png' : blob.type === 'image/jpeg' ? 'jpg' : 'webp');

/** この端末がプッシュ通知を受け取れる状態か */
async function deviceSubscribed(): Promise<boolean> {
  try {
    const reg = await pushRegistration();
    return Boolean(reg && (await reg.pushManager.getSubscription()) && Notification.permission === 'granted');
  } catch {
    return false;
  }
}

export const supabaseApi: DataApi = {
  async listCats() {
    const { data, error } = await supabase().from('cats').select('*').eq('is_active', true).order('created_at');
    if (error) fail(error);
    return (data as CatRow[]).map(toCat);
  },

  async getCat(id) {
    if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
    const { data, error } = await supabase().from('cats').select('*').eq('id', id).eq('is_active', true).maybeSingle();
    if (error) fail(error);
    return data ? toCat(data as CatRow) : null;
  },

  async listPosts({ cat = null, sort = 'new', userId, likedBy, favoritedBy, area, createdBefore, cursor, limit = PAGE_SIZE }) {
    const offset = cursor ? Number(cursor) || 0 : 0;
    let q = supabase().from('post_feed').select('*');
    if (cat === 'uncategorized') q = q.is('cat_id', null);
    else if (cat) q = q.eq('cat_id', cat);
    if (userId) q = q.eq('user_id', userId);
    // いいね・お気に入りの一覧はマイページ（自分）でだけ使う
    if (likedBy) q = q.eq('liked_by_me', true);
    if (favoritedBy) q = q.eq('favorited_by_me', true);
    if (area) q = q.eq('area_id', area);
    if (createdBefore) q = q.lt('created_at', createdBefore);
    if (sort === 'popular') q = q.order('like_count', { ascending: false });
    q = q.order('created_at', { ascending: false }).order('id', { ascending: false });
    // 1 件多く取り、続きがあるかを確かめる
    const { data, error } = await q.range(offset, offset + limit);
    if (error) fail(error);
    const rows = data as FeedRow[];
    return {
      items: rows.slice(0, limit).map(toPost),
      nextCursor: rows.length > limit ? String(offset + limit) : null,
    };
  },

  async getPost(id) {
    if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
    const { data, error } = await supabase().from('post_feed').select('*').eq('id', id).maybeSingle();
    if (error) fail(error);
    return data ? toPost(data as FeedRow) : null;
  },

  async summarizeAreas() {
    const { data, error } = await supabase().rpc('area_summary');
    if (error) fail(error);
    const out: Record<string, AreaSummary> = {};
    for (const r of data as { area_id: string; count: number; latest_at: string | null }[]) {
      out[r.area_id] = { count: r.count, latestAt: r.latest_at };
    }
    return out;
  },

  async createPost(input) {
    const err = validateCaption(input.caption) ?? (input.takenOn ? validateTakenOn(input.takenOn) : null);
    if (err) throw new AppError(err);
    const me = await myId();
    const path = `${me}/${crypto.randomUUID()}.${extOf(input.image)}`;
    const up = await supabase().storage.from('post-images').upload(path, input.image, { contentType: input.image.type, upsert: false });
    if (up.error) fail({ message: up.error.message }, '画像をアップロードできませんでした。');
    const { data, error } = await supabase()
      .from('posts')
      .insert({
        user_id: me,
        cat_id: input.catId,
        image_path: path,
        image_width: Math.round(input.width),
        image_height: Math.round(input.height),
        caption: input.caption.trim(),
        taken_on: input.takenOn,
        area_id: input.areaId,
        ...(input.location && { latitude: input.location.latitude, longitude: input.location.longitude }),
      })
      .select('id')
      .single();
    if (error) {
      // 投稿に失敗したら、上げた画像を消しておく
      await supabase().storage.from('post-images').remove([path]);
      fail(error, '投稿できませんでした。');
    }
    const post = await supabaseApi.getPost(data.id);
    if (!post) throw new AppError('投稿できませんでした。');
    return post;
  },

  async deletePost(id) {
    const { data, error } = await supabase().from('posts').delete().eq('id', id).select('image_path');
    if (error) fail(error, '削除できませんでした。');
    if (!data || data.length === 0) throw new AppError('自分の投稿だけ削除できます。');
    // 画像も消す（失敗しても投稿は消えているので、画面には出さない）
    const paths = (data as { image_path: string }[]).map((r) => r.image_path);
    const rm = await supabase().storage.from('post-images').remove(paths);
    if (rm.error) console.error(rm.error);
  },

  async toggleLike(postId) {
    const me = await myId();
    const { data: existing, error: e1 } = await supabase().from('likes').select('id').eq('post_id', postId).eq('user_id', me).maybeSingle();
    if (e1) fail(e1);
    const { error } = existing
      ? await supabase().from('likes').delete().eq('id', existing.id)
      : await supabase().from('likes').insert({ post_id: postId, user_id: me });
    if (error && error.code !== '23505') fail(error);
    const { count, error: e2 } = await supabase().from('likes').select('id', { count: 'exact', head: true }).eq('post_id', postId);
    if (e2) fail(e2);
    return { liked: !existing, likeCount: count ?? 0 };
  },

  async toggleFavorite(postId) {
    const me = await myId();
    const { data: existing, error: e1 } = await supabase().from('favorites').select('id').eq('post_id', postId).eq('user_id', me).maybeSingle();
    if (e1) fail(e1);
    const { error } = existing
      ? await supabase().from('favorites').delete().eq('id', existing.id)
      : await supabase().from('favorites').insert({ post_id: postId, user_id: me });
    if (error && error.code !== '23505') fail(error);
    return { favorited: !existing };
  },

  async listComments(postId) {
    const { data, error } = await supabase().from('comments').select(COMMENT_SELECT).eq('post_id', postId).order('created_at');
    if (error) fail(error);
    return (data as unknown as CommentRow[]).map(toComment);
  },

  async addComment(postId, content) {
    const err = validateComment(content);
    if (err) throw new AppError(err);
    const me = await myId();
    const { data, error } = await supabase()
      .from('comments')
      .insert({ post_id: postId, user_id: me, content: content.trim() })
      .select(COMMENT_SELECT)
      .single();
    if (error) fail(error, 'コメントできませんでした。');
    return toComment(data as unknown as CommentRow);
  },

  async deleteComment(commentId) {
    const { data, error } = await supabase().from('comments').delete().eq('id', commentId).select('id');
    if (error) fail(error, '削除できませんでした。');
    if (!data || data.length === 0) throw new AppError('このコメントは削除できません。');
  },

  async report({ targetType, targetId, reason }) {
    const me = await myId();
    const { error } = await supabase().from('reports').insert({ reporter_id: me, target_type: targetType, target_id: targetId, reason: reason.trim() });
    // 同じものを二度通報したときは、受け付け済みとして扱う
    if (error && error.code !== '23505') fail(error, '通報を送れませんでした。');
  },

  async getProfileByUsername(username) {
    const { data, error } = await supabase().from('profiles').select('id, username, avatar_url, bio, created_at').eq('username', username).maybeSingle();
    if (error) fail(error);
    return data ? toProfile(data as ProfileRow) : null;
  },

  async countPostsByUser(userId) {
    const { count, error } = await supabase().from('posts').select('id', { count: 'exact', head: true }).eq('user_id', userId);
    if (error) fail(error);
    return count ?? 0;
  },

  async countLikesReceived(userId) {
    const { data, error } = await supabase().from('post_feed').select('like_count').eq('user_id', userId);
    if (error) fail(error);
    return ((data ?? []) as { like_count: number }[]).reduce((sum, p) => sum + p.like_count, 0);
  },

  async updateProfile({ username, bio, avatar }) {
    const err = validateUsername(username) ?? validateBio(bio);
    if (err) throw new AppError(err);
    const me = await myId();
    const patch: Record<string, unknown> = { username: username.trim(), bio };
    // 差し替える前の画像（自分のフォルダのもの）を覚えておき、保存できたら消す
    let oldAvatarPath: string | null = null;
    if (avatar) {
      const { data: current } = await supabase().from('profiles').select('avatar_url').eq('id', me).maybeSingle();
      const marker = '/storage/v1/object/public/avatars/';
      const url = (current?.avatar_url as string | null) ?? '';
      const i = url.indexOf(marker);
      if (i >= 0) {
        const path = decodeURIComponent(url.slice(i + marker.length).split('?')[0]);
        if (path.startsWith(`${me}/`)) oldAvatarPath = path;
      }
    }
    if (avatar) {
      // ファイル名を毎回変えて、古い画像が表示に残らないようにする
      const path = `${me}/avatar-${Date.now()}.${extOf(avatar)}`;
      const up = await supabase().storage.from('avatars').upload(path, avatar, { contentType: avatar.type });
      if (up.error) fail({ message: up.error.message }, 'プロフィール画像をアップロードできませんでした。');
      patch.avatar_url = publicUrl('avatars', path);
    }
    const { data, error } = await supabase().from('profiles').update(patch).eq('id', me).select('id, username, avatar_url, bio, created_at').single();
    if (error) {
      if (error.code === '23505') throw new AppError('このユーザー名はすでに使われています。');
      fail(error, 'プロフィールを保存できませんでした。');
    }
    if (oldAvatarPath) {
      // 古い画像が残らないようにする（消せなくてもプロフィールは保存できている）
      const rm = await supabase().storage.from('avatars').remove([oldAvatarPath]);
      if (rm.error) console.error(rm.error);
    }
    return toProfile(data as ProfileRow);
  },

  async listBadges() {
    const { data, error } = await supabase().from('badges').select('id, name, description, icon, condition_type').order('sort');
    if (error) fail(error);
    return (data as { id: string; name: string; description: string; icon: Badge['icon']; condition_type: Badge['conditionType'] }[]).map((b) => ({
      id: b.id,
      name: b.name,
      description: b.description,
      icon: b.icon,
      conditionType: b.condition_type,
    }));
  },

  async listUserBadges(userId) {
    const { data, error } = await supabase()
      .from('user_badges')
      .select('acquired_at, badge:badges(id, name, description, icon, condition_type)')
      .eq('user_id', userId)
      .order('acquired_at');
    if (error) fail(error);
    return (data as unknown as { acquired_at: string; badge: { id: string; name: string; description: string; icon: Badge['icon']; condition_type: Badge['conditionType'] } }[]).map((r) => ({
      acquiredAt: r.acquired_at,
      badge: { id: r.badge.id, name: r.badge.name, description: r.badge.description, icon: r.badge.icon, conditionType: r.badge.condition_type },
    }));
  },

  async listNotifications() {
    const { data, error } = await supabase().from('notifications').select(NOTIFICATION_SELECT).order('created_at', { ascending: false }).limit(100);
    if (error) fail(error);
    return (data as unknown as NotificationRow[]).map(toNotification);
  },

  async countUnreadNotifications() {
    const { count, error } = await supabase().from('notifications').select('id', { count: 'exact', head: true }).eq('read', false);
    if (error) fail(error);
    return count ?? 0;
  },

  async markNotificationsRead() {
    const me = await myId();
    const { error } = await supabase().from('notifications').update({ read: true }).eq('user_id', me).eq('read', false);
    if (error) fail(error);
  },

  async sendTestNotification(type) {
    const { data: id, error } = await supabase().rpc('send_test_notification', { kind: type });
    if (error) fail(error, 'テスト通知を送れませんでした。');
    const { data, error: e2 } = await supabase().from('notifications').select(NOTIFICATION_SELECT).eq('id', id as string).single();
    if (e2) fail(e2);
    const n = toNotification(data as unknown as NotificationRow);
    // プッシュ通知はサーバーから届く。この端末で受け取れないときは画面の上に出す
    void announceServerNotification(n, await deviceSubscribed());
    return n;
  },

  async isAdmin() {
    const { data, error } = await supabase().rpc('is_admin');
    if (error) return false;
    return data === true;
  },

  async adminListReports(filter) {
    let q = supabase()
      .from('reports')
      .select('id, target_type, target_id, reason, status, created_at, reporter:profiles!reports_reporter_id_fkey(id, username, avatar_url)')
      .order('created_at', { ascending: false })
      .limit(200);
    if (filter === 'open') q = q.eq('status', 'open');
    const { data, error } = await q;
    if (error) fail(error, '通報を読み込めませんでした。');
    const rows = data as unknown as {
      id: string;
      target_type: 'post' | 'comment';
      target_id: string;
      reason: string;
      status: AdminReport['status'];
      created_at: string;
      reporter: Pick<ProfileRow, 'id' | 'username' | 'avatar_url'> | null;
    }[];
    // 通報された投稿・コメントの中身をまとめて読む（消されていれば見つからない）
    const commentIds = rows.filter((r) => r.target_type === 'comment').map((r) => r.target_id);
    const comments = new Map<string, Comment>();
    if (commentIds.length > 0) {
      const { data: cs, error: e2 } = await supabase().from('comments').select(COMMENT_SELECT).in('id', commentIds);
      if (e2) fail(e2);
      for (const c of (cs as unknown as CommentRow[]).map(toComment)) comments.set(c.id, c);
    }
    const postIds = [
      ...new Set([
        ...rows.filter((r) => r.target_type === 'post').map((r) => r.target_id),
        ...[...comments.values()].map((c) => c.postId),
      ]),
    ];
    const posts = new Map<string, Post>();
    if (postIds.length > 0) {
      const { data: ps, error: e3 } = await supabase().from('post_feed').select('*').in('id', postIds);
      if (e3) fail(e3);
      for (const p of (ps as FeedRow[]).map(toPost)) posts.set(p.id, p);
    }
    return rows.map((r) => {
      const comment = r.target_type === 'comment' ? (comments.get(r.target_id) ?? null) : null;
      const postId = r.target_type === 'post' ? r.target_id : comment?.postId;
      return {
        id: r.id,
        targetType: r.target_type,
        targetId: r.target_id,
        reason: r.reason,
        status: r.status,
        createdAt: r.created_at,
        reporter: r.reporter ? toSummary(r.reporter) : null,
        post: postId ? (posts.get(postId) ?? null) : null,
        comment,
      };
    });
  },

  async adminUpdateReport(id, status) {
    const { data, error } = await supabase().from('reports').update({ status }).eq('id', id).select('id');
    if (error) fail(error, '通報の状態を変えられませんでした。');
    if (!data || data.length === 0) throw new AppError('この操作をする権限がありません。');
  },

  async adminListCats() {
    const { data, error } = await supabase().from('cats').select('*').order('created_at');
    if (error) fail(error);
    return (data as CatRow[]).map(toCat);
  },

  async adminSaveCat(id, input) {
    const name = input.name.trim();
    if (!name) throw new AppError('名前を入力してください。');
    if ([...name].length > 30) throw new AppError('名前は30文字以内にしてください。');
    const clean = (v: string | null, max: number, label: string) => {
      const t = (v ?? '').trim();
      if ([...t].length > max) throw new AppError(`${label}は${max}文字以内にしてください。`);
      return t || null;
    };
    const row: Record<string, unknown> = {
      name,
      description: clean(input.description, 1000, '紹介文'),
      features: clean(input.features, 500, '見た目の特徴'),
      personality: clean(input.personality, 500, '性格'),
      first_recorded_on: input.firstRecordedOn || null,
      is_active: input.isActive,
    };
    let uploaded: string | null = null;
    if (input.image) {
      uploaded = `${crypto.randomUUID()}.${extOf(input.image)}`;
      const up = await supabase().storage.from('cat-images').upload(uploaded, input.image, { contentType: input.image.type });
      if (up.error) fail({ message: up.error.message }, '写真をアップロードできませんでした。');
      row.main_image_url = publicUrl('cat-images', uploaded);
    }
    const res = id
      ? await supabase().from('cats').update(row).eq('id', id).select('*')
      : await supabase().from('cats').insert(row).select('*');
    if (res.error || !res.data || res.data.length === 0) {
      if (uploaded) await supabase().storage.from('cat-images').remove([uploaded]);
      if (res.error) fail(res.error, '保存できませんでした。');
      throw new AppError('この操作をする権限がありません。');
    }
    return toCat(res.data[0] as CatRow);
  },

  serverPush: true,

  async getPushPublicKey() {
    const res = await fetch(functionsUrl('push'));
    if (!res.ok) throw new AppError('プッシュ通知の準備ができていません。時間をおいてもう一度お試しください。');
    const body = (await res.json()) as { publicKey?: string };
    if (!body.publicKey) throw new AppError('プッシュ通知の準備ができていません。');
    return body.publicKey;
  },

  async savePushSubscription({ endpoint, p256dh, auth }) {
    const { error } = await supabase().rpc('register_push_subscription', {
      p_endpoint: endpoint,
      p_p256dh: p256dh,
      p_auth: auth,
      p_user_agent: navigator.userAgent,
    });
    if (error) fail(error, 'プッシュ通知を登録できませんでした。');
  },

  async deletePushSubscription(endpoint) {
    const { error } = await supabase().from('push_subscriptions').delete().eq('endpoint', endpoint);
    if (error) fail(error);
  },

  async getNotificationPreferences() {
    const me = await myId();
    const { data, error } = await supabase().from('notification_preferences').select('comment, like, contest, badge').eq('user_id', me).maybeSingle();
    if (error) fail(error);
    const d = (data ?? {}) as Partial<NotificationPreferences>;
    return { comment: d.comment ?? true, like: d.like ?? true, contest: d.contest ?? true, badge: d.badge ?? true };
  },

  async updateNotificationPreferences(prefs) {
    const me = await myId();
    const { error } = await supabase().from('notification_preferences').update(prefs).eq('user_id', me);
    if (error) fail(error, '設定を保存できませんでした。');
  },

  async listRecentSightings() {
    const { data, error } = await supabase().rpc('recent_sightings');
    if (error) fail(error);
    return (data as { post_id: string; user_id: string; cat_name: string | null; latitude: number; longitude: number; created_at: string }[]).map((r) => ({
      postId: r.post_id,
      userId: r.user_id,
      catName: r.cat_name,
      latitude: r.latitude,
      longitude: r.longitude,
      createdAt: r.created_at,
    }));
  },

  async getNearbySettings() {
    const me = await myId();
    const { data, error } = await supabase()
      .from('notification_preferences')
      .select('location_enabled, nearby_enabled, nearby_radius')
      .eq('user_id', me)
      .maybeSingle();
    if (error) fail(error, '近くの猫のお知らせの設定を読み込めませんでした。');
    return {
      locationEnabled: data?.location_enabled ?? false,
      nearbyEnabled: data?.nearby_enabled ?? false,
      radius: NEARBY_RADII.find((r) => r === data?.nearby_radius) ?? DEFAULT_NEARBY_RADIUS,
    };
  },

  async updateNearbySettings({ locationEnabled, nearbyEnabled, radius }) {
    const me = await myId();
    const { error } = await supabase()
      .from('notification_preferences')
      .update({ location_enabled: locationEnabled, nearby_enabled: nearbyEnabled, nearby_radius: radius })
      .eq('user_id', me);
    if (error) fail(error, '設定を保存できませんでした。');
  },

  async claimNearbyNotification(postId) {
    const me = await myId();
    // すでに記録があれば何も追加されず、空の結果が返る
    const { data, error } = await supabase()
      .from('nearby_notifications')
      .upsert({ user_id: me, post_id: postId }, { onConflict: 'user_id,post_id', ignoreDuplicates: true })
      .select('id');
    if (error) fail(error);
    return (data ?? []).length > 0;
  },

  async listContests() {
    const { data, error } = await supabase().from('contests').select('id, title, description, starts_at, ends_at, status').order('starts_at', { ascending: false });
    if (error) fail(error);
    return (data as ContestRow[]).map(toContest);
  },

  async listJoinedContests(userId) {
    const { data, error } = await supabase()
      .from('contest_entries')
      .select('contest:contests(id, title, description, starts_at, ends_at, status)')
      .eq('user_id', userId);
    if (error) fail(error);
    const seen = new Map<string, ContestSummary>();
    for (const r of data as unknown as { contest: ContestRow | null }[]) if (r.contest) seen.set(r.contest.id, toContest(r.contest));
    return [...seen.values()];
  },
};
