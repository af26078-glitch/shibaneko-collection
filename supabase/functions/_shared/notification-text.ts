/**
 * 通知の文面と、押したときに開く画面。アプリ（src/lib/push.ts）と Edge Function（push）で共通に使う。
 * ここには Deno・ブラウザどちらでも動く素の TypeScript だけを書く。
 */
export type NotificationKind = 'like' | 'comment' | 'badge' | 'contest';

/** コメントの引用は長くなりすぎないように切る */
const QUOTE_MAX = 40;

export function buildNotificationText(n: { type: NotificationKind; actorName: string | null; text: string }): {
  title: string;
  body: string;
} {
  const who = n.actorName ? `${n.actorName}さん` : '誰か';
  switch (n.type) {
    case 'comment': {
      const chars = [...n.text];
      const quote = chars.length > QUOTE_MAX ? `${chars.slice(0, QUOTE_MAX).join('')}…` : n.text;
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
export function buildNotificationPath(type: NotificationKind, postId: string | null): string {
  if (postId) return `/posts/${postId}`;
  if (type === 'badge') return '/me';
  if (type === 'contest') return '/contests';
  return '/notifications';
}
