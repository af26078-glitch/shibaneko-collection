/**
 * プッシュ通知（「〜さんがコメントしました」「〜が始まりました」など）。
 *
 * 仕組み
 * - 端末（OS）の通知として出す：ブラウザの Notification API を使い、Service Worker（public/sw.js）があればそこから出す。
 *   通知を押すと、その写真やコンテストの画面が開く。
 * - 端末の通知が使えないとき（許可されていない、埋め込み表示の中、対応していないブラウザ）は、
 *   アプリの画面の上にバナー（PushBanner）で出す。
 * - 種類ごと（コメント・いいね・称号・コンテスト）にオン・オフでき、設定はこの端末に保存する。
 *
 * Phase 1（仮データ）では、通知が作られたときに mock がここの deliverPush を呼ぶ。
 * Phase 2 では、notifications テーブルへの追加をきっかけにサーバー（Supabase Edge Function）が
 * Web Push を送り、public/sw.js の push イベントで同じ文面を出す（文面は notificationText を共通で使う）。
 */
import { buildNotificationPath, buildNotificationText } from '../../supabase/functions/_shared/notification-text.ts';
import type { AppNotification, NotificationPreferences, NotificationType } from './api/types';
import { isStandalone, platform } from './install';

export const NOTIFICATION_TYPES: { type: NotificationType; label: string; example: string }[] = [
  { type: 'comment', label: 'コメント', example: '〇〇さんがコメントしました' },
  { type: 'like', label: 'いいね', example: '〇〇さんがあなたの写真にいいねしました' },
  { type: 'contest', label: 'コンテスト・企画', example: '「〇〇」が始まりました' },
  { type: 'badge', label: 'バッジ（称号）', example: '称号「〇〇」を獲得しました' },
];

/** 通知の文面（端末の通知・バナー・サーバーの Web Push で共通。中身は supabase/functions/_shared にある） */
export function notificationText(n: Pick<AppNotification, 'type' | 'actor' | 'text'>): { title: string; body: string } {
  return buildNotificationText({ type: n.type, actorName: n.actor?.username ?? null, text: n.text });
}

/** 通知を押したときに開く画面（アプリ内のパス） */
export function notificationPath(n: Pick<AppNotification, 'type' | 'post'>): string {
  return buildNotificationPath(n.type, n.post?.id ?? null);
}

/** アプリ内のパス → ブラウザで開く URL（スマホ用プロトタイプは #/ 形式） */
export function appUrl(path: string): string {
  const base = import.meta.env.BASE_URL;
  return import.meta.env.VITE_ROUTER === 'hash' ? `${base}#${path}` : `${base.replace(/\/$/, '')}${path}`;
}

// ---- 種類ごとのオン・オフ（この端末に保存。Phase 2 ではプロフィールの設定として DB に保存する） ----

export type PushSettings = NotificationPreferences;
const SETTINGS_KEY = 'shibaneko:push-settings';
export const DEFAULT_PUSH_SETTINGS: PushSettings = { comment: true, like: true, contest: true, badge: true };

export function loadPushSettings(): PushSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_PUSH_SETTINGS };
    const saved = JSON.parse(raw) as Partial<PushSettings>;
    const out = { ...DEFAULT_PUSH_SETTINGS };
    for (const { type } of NOTIFICATION_TYPES) if (typeof saved[type] === 'boolean') out[type] = saved[type]!;
    return out;
  } catch {
    return { ...DEFAULT_PUSH_SETTINGS };
  }
}

export function savePushSettings(s: PushSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
  } catch {
    /* 保存できなくても、この画面を開いている間は効く */
  }
}

// ---- 端末の通知が使えるか ----

export type PushStatus =
  /** このブラウザは通知に対応していない */
  | 'unsupported'
  /** 埋め込み表示（iframe）の中なので、許可を求められない */
  | 'embedded'
  /** iPhone/iPad で、ホーム画面に追加していない（iOS はホーム画面のアプリからだけ通知を受け取れる） */
  | 'ios-needs-install'
  | 'default'
  | 'granted'
  | 'denied';

function isEmbedded(): boolean {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export function pushStatus(): PushStatus {
  if (isEmbedded()) return 'embedded';
  if (!('Notification' in window)) return platform() === 'ios' && !isStandalone() ? 'ios-needs-install' : 'unsupported';
  return Notification.permission;
}

/** 端末の通知を許可してもらう（ボタンを押したときだけ呼ぶ） */
export async function requestPushPermission(): Promise<PushStatus> {
  const status = pushStatus();
  if (status !== 'default') return status;
  try {
    await Notification.requestPermission();
  } catch {
    /* 古いブラウザや埋め込み表示では失敗することがある */
  }
  return pushStatus();
}

// ---- Service Worker ----

let registration: Promise<ServiceWorkerRegistration | null> | null = null;

/** 登録済みの Service Worker（ない・使えないときは null） */
export function pushRegistration(): Promise<ServiceWorkerRegistration | null> {
  return registration ?? Promise.resolve(null);
}

/** 起動時に 1 回呼ぶ。対応していない環境や開発中は何もしない */
export function registerPushServiceWorker(): void {
  // Service Worker からの「通知が届いた」を受け取って、一覧と未読の数を新しくする
  if ('serviceWorker' in navigator && !isEmbedded()) {
    navigator.serviceWorker.addEventListener('message', (e: MessageEvent) => {
      if ((e.data as { type?: string } | null)?.type === 'notification-arrived') {
        window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED_EVENT));
        window.dispatchEvent(new Event(NOTIFICATION_ARRIVED_EVENT));
      }
    });
  }
  if (registration || !('serviceWorker' in navigator) || isEmbedded() || !window.isSecureContext) return;
  if (import.meta.env.DEV) return;
  registration = navigator.serviceWorker
    .register(`${import.meta.env.BASE_URL}sw.js`)
    .then(() => navigator.serviceWorker.ready)
    .catch(() => null);
}

// ---- 届ける ----

export interface PushBannerDetail {
  id: string;
  title: string;
  body: string;
  path: string;
}
export const PUSH_BANNER_EVENT = 'push:banner';
/** 未読の数を数え直す合図（useUnreadCount が聞いている） */
export const NOTIFICATIONS_CHANGED_EVENT = 'notifications:read';
/** 新しい通知が届いた合図（通知一覧が読み直す） */
export const NOTIFICATION_ARRIVED_EVENT = 'notifications:new';

/**
 * 新しい通知を届ける。設定でオフの種類は出さない。
 * 端末の通知が許可されていればそれで出し、だめならアプリ内のバナーで出す。
 * 戻り値は実際にどちらで出したか（出さなかったときは null）。
 */
export async function deliverPush(n: AppNotification): Promise<'system' | 'banner' | null> {
  window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED_EVENT));
  window.dispatchEvent(new Event(NOTIFICATION_ARRIVED_EVENT));
  if (!loadPushSettings()[n.type]) return null;

  const detail: PushBannerDetail = { id: n.id, ...notificationText(n), path: notificationPath(n) };
  if (await showDeviceNotification(detail)) return 'system';
  window.dispatchEvent(new CustomEvent(PUSH_BANNER_EVENT, { detail }));
  return 'banner';
}

/** 端末（OS）の通知として出す。出せなければ false */
async function showDeviceNotification({ id, title, body, path }: PushBannerDetail): Promise<boolean> {
  if (pushStatus() !== 'granted') return false;
  const icon = `${import.meta.env.BASE_URL}icons/icon-192.png`;
  try {
    const reg = registration ? await registration : null;
    if (reg) {
      await reg.showNotification(title, { body, icon, tag: id, data: { url: appUrl(path) } });
    } else {
      const sys = new Notification(title, { body, icon, tag: id });
      sys.onclick = () => {
        window.focus();
        window.location.assign(appUrl(path));
        sys.close();
      };
    }
    return true;
  } catch {
    return false;
  }
}

/** 近くの猫のお知らせ。画面を見ているときは画面の上に、ほかのタブやアプリを見ているときは端末の通知で出す */
export async function deliverNearby(detail: PushBannerDetail): Promise<void> {
  if (document.visibilityState !== 'visible' && (await showDeviceNotification(detail))) return;
  window.dispatchEvent(new CustomEvent(PUSH_BANNER_EVENT, { detail }));
}

/**
 * サーバーが送った通知を、この画面にも知らせる（一覧と未読の数を新しくする）。
 * この端末がプッシュ通知を受け取れないときは、代わりに画面の上のバナーで出す。
 */
export async function announceServerNotification(n: AppNotification, subscribed: boolean): Promise<void> {
  window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED_EVENT));
  window.dispatchEvent(new Event(NOTIFICATION_ARRIVED_EVENT));
  if (subscribed || !loadPushSettings()[n.type]) return;
  const { title, body } = notificationText(n);
  const detail: PushBannerDetail = { id: n.id, title, body, path: notificationPath(n) };
  window.dispatchEvent(new CustomEvent(PUSH_BANNER_EVENT, { detail }));
}
