/** 入力チェック。Phase 2 で作る DB の CHECK 制約と同じ条件にそろえる。 */
import { todayISODate } from './format';

export const LIMITS = {
  captionMax: 300,
  commentMax: 500,
  bioMax: 160,
  usernameMin: 3,
  usernameMax: 30,
  imageMaxBytes: 10 * 1024 * 1024,
} as const;

export const ACCEPTED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

const length = (s: string) => [...s].length;

export function validateImageFile(file: { type: string; size: number }): string | null {
  if (!(ACCEPTED_IMAGE_TYPES as readonly string[]).includes(file.type)) return 'JPEG・PNG・WebP の画像を選んでください。';
  if (file.size > LIMITS.imageMaxBytes) return '画像のサイズが大きすぎます（10MBまで）。';
  return null;
}

export function validateCaption(caption: string): string | null {
  if (length(caption.trim()) > LIMITS.captionMax) return `キャプションは${LIMITS.captionMax}文字以内で入力してください。`;
  return null;
}

/** 撮影日：空は可。未来の日付は不可 */
export function validateTakenOn(value: string, now: Date = new Date()): string | null {
  if (value === '') return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(new Date(value).getTime())) return '撮影日の形式が正しくありません。';
  if (value > todayISODate(now)) return '撮影日に未来の日付は選べません。';
  return null;
}

/** コメント：前後の空白を除いて 1〜500 文字 */
export function validateComment(content: string): string | null {
  const t = content.trim();
  if (t.length === 0) return 'コメントを入力してください。';
  if (length(t) > LIMITS.commentMax) return `コメントは${LIMITS.commentMax}文字以内で入力してください。`;
  return null;
}

export function validateUsername(username: string): string | null {
  const t = username.trim();
  if (t.length < LIMITS.usernameMin || t.length > LIMITS.usernameMax)
    return `ユーザー名は${LIMITS.usernameMin}〜${LIMITS.usernameMax}文字で入力してください。`;
  if (!/^[a-zA-Z0-9_.]+$/.test(t)) return 'ユーザー名には半角英数字と「_」「.」だけが使えます。';
  return null;
}

export function validateBio(bio: string): string | null {
  if (length(bio) > LIMITS.bioMax) return `自己紹介は${LIMITS.bioMax}文字以内で入力してください。`;
  return null;
}
