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
import type { AppNotification, NotificationType } from './api/types';

export const NOTIFICATION_TYPES: { type: NotificationType; label: string; example: string }[] = [
  { type: 'comment', label: 'コメント', example: '〇〇さんがコメントしました' },
  { type: 'like', label: 'いいね', example: '〇〇さんがあなたの写真にいいねしました' },
  { type: 'contest', label: 'コンテスト・企画', example: '「〇〇」が始まりました' },
  { type: 'badge', label: '称号', example: '称号「〇〇」を獲得しました' },
];

/** コメントの引用は長くなりすぎないように切る */
const QUOTE_MAX = 40;

/** 通知の文面（端末の通知・バナー・Phase 2 のサーバーで共通） */
export function notificationText(n: Pick<AppNotification, 'type' | 'actor' | 'text'>): { title: string; body: string } {
  const who = n.actor ? `${n.actor.username}さん` : '誰か';
  switch (n.type) {
    case 'comment': {
      const quote = n.text.length > QUOTE_MAX ? `${n.text.slice(0, QUOTE_MAX)}…` : n.text;
      return { title: `${who}がコメントしました`, body: quote ? `「${quote}」` : 'あなたの写真にコメントがつきました' };
    }
    case 'like':
      return { title: `${who}がいいねしました`, body: 'あなたの写真にいいねがつきました' };
    case 'contest':
      return { title: `「${n.text}」が始まりました`, body: 'フォトコンテスト・企画に参加してみよう' };
    case 'badge':
      return { title: `称号「${n.text}」を獲得しました`, body: 'マイページで確認できます' };
  }
}

/** 通知を押したときに開く画面（アプリ内のパス） */
export function notificationPath(n: Pick<AppNotification, 'type' | 'post'>): string {
  if (n.post) return `/posts/${n.post.id}`;
  if (n.type === 'badge') return '/me';
  if (n.type === 'contest') return '/contests';
  return '/notifications';
}

/** アプリ内のパス → ブラウザで開く URL（スマホ用プロトタイプは #/ 形式） */
export function appUrl(path: string): string {
  const base = import.meta.env.BASE_URL;
  return import.meta.env.VITE_ROUTER === 'hash' ? `${base}#${path}` : `${base.replace(/\/$/, '')}${path}`;
}

// ---- 種類ごとのオン・オフ（この端末に保存。Phase 2 ではプロフィールの設定として DB に保存する） ----

export type PushSettings = Record<NotificationType, boolean>;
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

function isIos(): boolean {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

function isStandalone(): boolean {
  return window.matchMedia?.('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
}

export function pushStatus(): PushStatus {
  if (isEmbedded()) return 'embedded';
  if (!('Notification' in window)) return isIos() && !isStandalone() ? 'ios-needs-install' : 'unsupported';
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

/** 起動時に 1 回呼ぶ。対応していない環境や開発中は何もしない */
export function registerPushServiceWorker(): void {
  if (registration || !('serviceWorker' in navigator) || isEmbedded() || !window.isSecureContext) return;
  if (import.meta.env.DEV) return;
  registration = navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => null);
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

  const { title, body } = notificationText(n);
  const path = notificationPath(n);
  const icon = `${import.meta.env.BASE_URL}favicon.svg`;

  if (pushStatus() === 'granted') {
    try {
      const reg = registration ? await registration : null;
      if (reg) {
        await reg.showNotification(title, { body, icon, tag: n.id, data: { url: appUrl(path) } });
      } else {
        const sys = new Notification(title, { body, icon, tag: n.id });
        sys.onclick = () => {
          window.focus();
          window.location.assign(appUrl(path));
          sys.close();
        };
      }
      return 'system';
    } catch {
      /* 端末の通知で出せなければ、下のバナーにする */
    }
  }

  const detail: PushBannerDetail = { id: n.id, title, body, path };
  window.dispatchEvent(new CustomEvent(PUSH_BANNER_EVENT, { detail }));
  return 'banner';
}
