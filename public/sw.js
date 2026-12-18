/* 芝猫あつめの Service Worker：プッシュ通知の表示と、通知を押したときに画面を開くことだけを行う（キャッシュはしない）。
 *
 * Phase 2：サーバー（Supabase Edge Function）から Web Push で次の形の JSON が届く想定。
 *   { "title": "sample_lensさんがコメントしました", "body": "「かわいい」", "url": "./#/posts/xxx", "tag": "通知の id" }
 * 文面は src/lib/push.ts の notificationText と同じ規則で作る。
 */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : '' };
  }
  const title = data.title || '芝猫あつめ';
  event.waitUntil(
    Promise.all([
      self.registration.showNotification(title, {
        body: data.body || '',
        icon: new URL('icons/icon-192.png', self.registration.scope).href,
        tag: data.tag,
        data: { url: data.url || self.registration.scope },
      }),
      // 開いている画面にも知らせて、通知の一覧と未読の数をすぐ新しくする
      self.clients
        .matchAll({ type: 'window', includeUncontrolled: true })
        .then((windows) => windows.forEach((w) => w.postMessage({ type: 'notification-arrived' }))),
    ]),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = new URL((event.notification.data && event.notification.data.url) || '', self.registration.scope).href;
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      for (const w of windows) {
        if (w.url.startsWith(self.registration.scope) && 'focus' in w) {
          await w.focus();
          if ('navigate' in w) await w.navigate(url);
          return;
        }
      }
      await self.clients.openWindow(url);
    })(),
  );
});
