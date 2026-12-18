/**
 * Edge Function「push」：Web Push（プッシュ通知）を送る。
 *
 * - GET  … アプリが購読するときに使う公開鍵（VAPID）を返す。鍵がまだなければここで作って保存する
 *          （秘密鍵は push_keys テーブルにだけ置き、外には出さない）
 * - POST { "notification_id": "..." } … notifications に行が追加されたとき、DB のトリガーが呼ぶ。
 *          その通知の受け取り手の端末すべてに送る。同じ通知は二度送らない（pushed_at）
 *
 * 誰でも呼べる URL だが、POST で送れるのは「作られたばかりで、まだ送っていない通知」を
 * 「その通知の受け取り手」へ送ることだけなので、ほかの人に勝手な通知を送ることはできない。
 * デプロイ時は JWT の確認を切る（verify_jwt = false。supabase/config.toml）。
 */
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';
import { buildNotificationPath, buildNotificationText } from '../_shared/notification-text.ts';
import type { NotificationKind } from '../_shared/notification-text.ts';

const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false },
});

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
};
const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

/** 作ってからこれより時間がたった通知は送らない（トリガー以外から古い通知を送り直されないように） */
const MAX_AGE_MS = 10 * 60 * 1000;

async function vapidKeys(): Promise<{ publicKey: string; privateKey: string }> {
  const { data } = await supabase.from('push_keys').select('public_key, private_key').eq('id', 1).maybeSingle();
  if (data) return { publicKey: data.public_key, privateKey: data.private_key };
  const keys = webpush.generateVAPIDKeys();
  // 同時に作られたときは先に保存されたほうを使う
  await supabase.from('push_keys').upsert({ id: 1, public_key: keys.publicKey, private_key: keys.privateKey }, { onConflict: 'id', ignoreDuplicates: true });
  const { data: saved } = await supabase.from('push_keys').select('public_key, private_key').eq('id', 1).single();
  return { publicKey: saved!.public_key, privateKey: saved!.private_key };
}

async function send(notificationId: string): Promise<{ sent: number; removed: number; skipped?: string }> {
  // 「まだ送っていない」通知を、送信済みにしながら取り出す（二重送信を防ぐ）
  const { data: n } = await supabase
    .from('notifications')
    .update({ pushed_at: new Date().toISOString() })
    .eq('id', notificationId)
    .is('pushed_at', null)
    .select('id, user_id, type, actor_id, post_id, text, created_at')
    .maybeSingle();
  if (!n) return { sent: 0, removed: 0, skipped: 'already-sent-or-missing' };
  if (Date.now() - new Date(n.created_at).getTime() > MAX_AGE_MS) return { sent: 0, removed: 0, skipped: 'too-old' };

  const type = n.type as NotificationKind;
  const { data: prefs } = await supabase.from('notification_preferences').select('*').eq('user_id', n.user_id).maybeSingle();
  if (prefs && prefs[type] === false) return { sent: 0, removed: 0, skipped: 'turned-off' };

  const { data: subs } = await supabase.from('push_subscriptions').select('id, endpoint, p256dh, auth').eq('user_id', n.user_id);
  if (!subs || subs.length === 0) return { sent: 0, removed: 0, skipped: 'no-subscription' };

  let actorName: string | null = null;
  if (n.actor_id) {
    const { data: actor } = await supabase.from('profiles').select('username').eq('id', n.actor_id).maybeSingle();
    actorName = actor?.username ?? null;
  }
  const { title, body } = buildNotificationText({ type, actorName, text: n.text });
  // アプリはハッシュ形式の URL（#/posts/...）。Service Worker の scope からの相対で開く
  const payload = JSON.stringify({ title, body, tag: n.id, url: `./#${buildNotificationPath(type, n.post_id)}` });

  const keys = await vapidKeys();
  // 送り主（subject）は実在する URL にする。Apple はダミーのアドレス（.invalid など）だと 403 で断る
  webpush.setVapidDetails(Deno.env.get('VAPID_SUBJECT') ?? 'https://af26078-glitch.github.io/shibaneko-collection/', keys.publicKey, keys.privateKey);

  let sent = 0;
  const gone: string[] = [];
  await Promise.all(
    subs.map(async (s) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 60 * 60 * 24 });
        sent++;
      } catch (e) {
        const status = (e as { statusCode?: number }).statusCode;
        // 404/410：その端末の購読はもう無効なので消す
        if (status === 404 || status === 410) gone.push(s.id);
        else console.error('push failed', status, (e as { body?: string }).body ?? (e as Error).message);
      }
    }),
  );
  if (gone.length > 0) await supabase.from('push_subscriptions').delete().in('id', gone);
  return { sent, removed: gone.length };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    if (req.method === 'GET') {
      const { publicKey } = await vapidKeys();
      return json({ publicKey });
    }
    if (req.method === 'POST') {
      const body = await req.json().catch(() => ({}));
      const id = typeof body?.notification_id === 'string' ? body.notification_id : '';
      if (!/^[0-9a-f-]{36}$/i.test(id)) return json({ error: 'notification_id が必要です' }, 400);
      return json(await send(id));
    }
    return json({ error: 'GET か POST で呼んでください' }, 405);
  } catch (e) {
    console.error(e);
    return json({ error: 'プッシュ通知を送れませんでした' }, 500);
  }
});
