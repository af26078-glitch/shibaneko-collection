/**
 * データ層の型と窓口（DataApi）。
 * Phase 1 は mock 実装、Phase 2 で同じ DataApi の形の Supabase 実装を作って差し替える。
 * 画面側は DataApi だけを使い、mock / Supabase の違いを意識しない。
 */
import type { AreaSummary } from '../areas';
import type { LatLng, NearbyRadius } from '../geo';

export interface Profile {
  id: string;
  username: string;
  avatarUrl: string | null;
  bio: string;
  createdAt: string;
}

export type ProfileSummary = Pick<Profile, 'id' | 'username' | 'avatarUrl'>;

export interface Cat {
  id: string;
  name: string;
  /** 紹介文（自由記述） */
  description: string | null;
  /** 見た目の特徴 */
  features: string | null;
  /** 性格（確認できている情報のみ） */
  personality: string | null;
  mainImageUrl: string | null;
  /** 初めて記録された日（YYYY-MM-DD） */
  firstRecordedOn: string | null;
  isActive: boolean;
  createdAt: string;
}

export type CatSummary = Pick<Cat, 'id' | 'name'>;

export interface Post {
  id: string;
  userId: string;
  author: ProfileSummary;
  /** null のときは「未分類」 */
  catId: string | null;
  cat: CatSummary | null;
  /** null のときはプレースホルダーを表示する（サンプル投稿など） */
  imageUrl: string | null;
  imageWidth: number;
  imageHeight: number;
  caption: string;
  /** 撮影日（YYYY-MM-DD、任意） */
  takenOn: string | null;
  /** 大まかなエリア（任意）。場所つきの投稿でも、座標はここには出ない（Sighting だけ） */
  areaId: string | null;
  /** 投稿日時（自動） */
  createdAt: string;
  updatedAt: string;
  likeCount: number;
  commentCount: number;
  likedByMe: boolean;
  favoritedByMe: boolean;
  /** 仮データのサンプル投稿か（画面で「サンプル」と表示する） */
  isSample: boolean;
}

export interface Comment {
  id: string;
  postId: string;
  userId: string;
  author: ProfileSummary;
  content: string;
  createdAt: string;
}

export type ContestStatus = 'draft' | 'open' | 'closed';

export interface ContestSummary {
  id: string;
  title: string;
  description: string;
  startsAt: string;
  endsAt: string;
  status: ContestStatus;
  isSample: boolean;
}

export type BadgeConditionType = 'first_post' | 'likes_given' | 'votes_cast' | 'contest_entry' | 'contest_winner';

export interface Badge {
  id: string;
  name: string;
  description: string;
  /** 画面側でアイコンに対応づけるキー */
  icon: 'camera' | 'heart' | 'megaphone' | 'flag' | 'trophy';
  conditionType: BadgeConditionType;
}

export interface UserBadge {
  badge: Badge;
  acquiredAt: string;
}

export type NotificationType = 'like' | 'comment' | 'badge' | 'contest';

/** 通知（Figma の「通知」画面を参考に追加。Phase 2 で notifications テーブルとトリガーで作る） */
export interface AppNotification {
  id: string;
  type: NotificationType;
  /** 通知のきっかけになったユーザー（いいね・コメントのとき） */
  actor: ProfileSummary | null;
  /** 関係する写真（いいね・コメントのとき） */
  post: Pick<Post, 'id' | 'imageUrl' | 'imageWidth' | 'imageHeight' | 'isSample'> | null;
  /** コメントの冒頭、称号名、企画名など */
  text: string;
  createdAt: string;
  read: boolean;
  isSample: boolean;
}

export type PostSort = 'new' | 'popular';
/** 猫で絞り込む：猫の id / 'uncategorized'（未分類）/ null（すべて） */
export type CatFilter = string | 'uncategorized' | null;

export interface ListPostsParams {
  cat?: CatFilter;
  sort?: PostSort;
  userId?: string;
  likedBy?: string;
  favoritedBy?: string;
  /** エリアで絞り込む */
  area?: string;
  /** この日時より前に投稿されたものだけ（振り返り用） */
  createdBefore?: string;
  /** 続きを取得するための値（中身は実装ごとに異なる） */
  cursor?: string | null;
  limit?: number;
}

export interface Page<T> {
  items: T[];
  nextCursor: string | null;
}

export interface NewPostInput {
  /** canvas で処理済みの画像（EXIF 除去・縮小済み） */
  image: Blob;
  width: number;
  height: number;
  catId: string | null;
  caption: string;
  takenOn: string | null;
  areaId: string | null;
  /** 見かけた場所。投稿する人が「今いる場所も記録する」をオンにしたときだけ入る */
  location: LatLng | null;
}

/** 場所つきの最近の目撃投稿（投稿から1時間だけ読める） */
export interface Sighting extends LatLng {
  postId: string;
  userId: string;
  catName: string | null;
  createdAt: string;
}

/** 近くの猫のお知らせの設定（ユーザーごと） */
export interface NearbySettings {
  /** 現在地を使うか */
  locationEnabled: boolean;
  /** 近くの猫を知らせるか（オンのときは locationEnabled もオン） */
  nearbyEnabled: boolean;
  radius: NearbyRadius;
}

export type NotificationPreferences = Record<NotificationType, boolean>;

export interface PushSubscriptionInput {
  endpoint: string;
  p256dh: string;
  auth: string;
}

/** 管理者が見る通報（通報された投稿・コメントの中身つき。消されていれば null） */
export interface AdminReport {
  id: string;
  targetType: 'post' | 'comment';
  targetId: string;
  reason: string;
  status: 'open' | 'resolved' | 'dismissed';
  createdAt: string;
  reporter: ProfileSummary | null;
  /** 通報された投稿（コメントの通報なら、そのコメントがついた投稿） */
  post: Post | null;
  comment: Comment | null;
}

/** 管理者が猫のプロフィールを保存するときの入力 */
export interface CatInput {
  name: string;
  description: string | null;
  features: string | null;
  personality: string | null;
  firstRecordedOn: string | null;
  isActive: boolean;
  /** 新しいプロフィール写真（変えないときは null） */
  image: Blob | null;
}

export interface ReportInput {
  targetType: 'post' | 'comment';
  targetId: string;
  reason: string;
}

export interface DataApi {
  listCats(): Promise<Cat[]>;
  getCat(id: string): Promise<Cat | null>;

  listPosts(params: ListPostsParams): Promise<Page<Post>>;
  getPost(id: string): Promise<Post | null>;
  /** エリアごとの写真の枚数といちばん新しい投稿の日時。キーはエリアの id */
  summarizeAreas(): Promise<Record<string, AreaSummary>>;
  createPost(input: NewPostInput): Promise<Post>;
  deletePost(id: string): Promise<void>;

  toggleLike(postId: string): Promise<{ liked: boolean; likeCount: number }>;
  toggleFavorite(postId: string): Promise<{ favorited: boolean }>;

  listComments(postId: string): Promise<Comment[]>;
  addComment(postId: string, content: string): Promise<Comment>;
  deleteComment(commentId: string): Promise<void>;

  report(input: ReportInput): Promise<void>;

  getProfileByUsername(username: string): Promise<Profile | null>;
  countPostsByUser(userId: string): Promise<number>;
  /** そのユーザーの写真についた「いいね」の合計 */
  countLikesReceived(userId: string): Promise<number>;
  updateProfile(patch: { username: string; bio: string; avatar?: Blob | null }): Promise<Profile>;

  listBadges(): Promise<Badge[]>;
  listUserBadges(userId: string): Promise<UserBadge[]>;

  /** ログイン中のユーザーへの通知（新しい順） */
  listNotifications(): Promise<AppNotification[]>;
  countUnreadNotifications(): Promise<number>;
  markNotificationsRead(): Promise<void>;
  /**
   * 自分あてにテスト通知を 1 件作り、プッシュ通知で届ける（通知の設定画面の「テスト通知」）。
   * Phase 2 では Edge Function を呼び、サーバーから Web Push を送る。
   */
  sendTestNotification(type: NotificationType): Promise<AppNotification>;

  // ---- 管理者（権限は DB 側の is_admin() と RLS で確かめる。画面で隠すだけではない） ----
  /** ログイン中のユーザーが管理者か */
  isAdmin(): Promise<boolean>;
  adminListReports(filter: 'open' | 'all'): Promise<AdminReport[]>;
  adminUpdateReport(id: string, status: 'resolved' | 'dismissed'): Promise<void>;
  /** 非表示の猫も含めた一覧 */
  adminListCats(): Promise<Cat[]>;
  /** id が null なら新しく追加する */
  adminSaveCat(id: string | null, input: CatInput): Promise<Cat>;

  /** サーバーからプッシュ通知を送る実装か（false＝アプリを開いているあいだだけ、この端末で出す） */
  readonly serverPush: boolean;
  /** 購読に使う公開鍵（VAPID）。serverPush が false なら null */
  getPushPublicKey(): Promise<string | null>;
  /** この端末の購読を、ログイン中のユーザーのものとして保存する */
  savePushSubscription(sub: PushSubscriptionInput): Promise<void>;
  deletePushSubscription(endpoint: string): Promise<void>;
  /** 通知の種類ごとのオン・オフ */
  getNotificationPreferences(): Promise<NotificationPreferences>;
  updateNotificationPreferences(prefs: NotificationPreferences): Promise<void>;

  // ---- 近くの猫のお知らせ（距離の計算は端末の中で行い、利用者の現在地はサーバーに送らない） ----
  /** 1時間以内に投稿された、場所つきの目撃投稿 */
  listRecentSightings(): Promise<Sighting[]>;
  getNearbySettings(): Promise<NearbySettings>;
  updateNearbySettings(settings: NearbySettings): Promise<void>;
  /** この投稿を知らせたと記録する。はじめてなら true、すでに知らせていれば false（ほかの端末・タブも含む） */
  claimNearbyNotification(postId: string): Promise<boolean>;

  listContests(): Promise<ContestSummary[]>;
  listJoinedContests(userId: string): Promise<ContestSummary[]>;
}

export const PAGE_SIZE = 20;
