/**
 * この端末をプッシュ通知の送り先として登録する（サーバーから送る実装のときだけ）。
 * push.ts は mock からも使うので、api を使う処理はこちらに分けている。
 */
import { api } from './api';
import { AppError } from './errors';
import { pushRegistration, pushStatus, requestPushPermission } from './push';
import type { PushStatus } from './push';

/** 公開鍵（base64url）を、ブラウザの購読で使う形にする */
function keyBytes(base64url: string): Uint8Array<ArrayBuffer> {
  const pad = '='.repeat((4 - (base64url.length % 4)) % 4);
  const raw = atob((base64url + pad).replace(/-/g, '+').replace(/_/g, '/'));
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

const toBase64Url = (buf: ArrayBuffer | null) =>
  buf ? btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') : '';

/**
 * 通知を許可してもらい、許可されたらこの端末を登録する。
 * すでに許可済みなら登録だけやり直す（ログインし直したときなど）。
 */
export async function enablePush(): Promise<PushStatus> {
  const status = pushStatus() === 'granted' ? 'granted' : await requestPushPermission();
  if (status !== 'granted' || !api.serverPush) return status;

  const reg = await pushRegistration();
  if (!reg) throw new AppError('この画面ではプッシュ通知を登録できません。アプリの URL をブラウザで直接開いてください。');
  const key = await api.getPushPublicKey();
  if (!key) return status;

  let sub = await reg.pushManager.getSubscription();
  // 鍵が変わっていたら作り直す
  const current = sub?.options.applicationServerKey ? toBase64Url(sub.options.applicationServerKey) : null;
  if (sub && current && current !== key) {
    await sub.unsubscribe();
    sub = null;
  }
  sub ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key) });
  await api.savePushSubscription({
    endpoint: sub.endpoint,
    p256dh: toBase64Url(sub.getKey('p256dh')),
    auth: toBase64Url(sub.getKey('auth')),
  });
  return status;
}

/** この端末がサーバーからのプッシュ通知を受け取れる状態か */
export async function isPushSubscribed(): Promise<boolean> {
  if (!api.serverPush || pushStatus() !== 'granted') return false;
  try {
    const reg = await pushRegistration();
    return Boolean(await reg?.pushManager.getSubscription());
  } catch {
    return false;
  }
}
