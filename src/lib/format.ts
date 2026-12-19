/** 日付まわりの表示 */

/** 「たった今」「5分前」「3日前」、1週間以上前は日付 */
export function formatRelativeTime(iso: string, now: Date = new Date()): string {
  const date = new Date(iso);
  const sec = Math.floor((now.getTime() - date.getTime()) / 1000);
  if (Number.isNaN(sec)) return '';
  if (sec < 60) return 'たった今';
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}分前`;
  const hour = Math.floor(min / 60);
  if (hour < 24) return `${hour}時間前`;
  const day = Math.floor(hour / 24);
  if (day < 7) return `${day}日前`;
  return formatDate(iso, { withYear: now.getFullYear() !== date.getFullYear() });
}

/** 2026年4月1日 / 4月1日。"2026-04-01" のような日付だけの文字列も受け付ける */
export function formatDate(value: string, { withYear = true }: { withYear?: boolean } = {}): string {
  const d = parseDateLike(value);
  if (!d) return '';
  const md = `${d.getMonth() + 1}月${d.getDate()}日`;
  return withYear ? `${d.getFullYear()}年${md}` : md;
}

/** 12月19日 14:30（今年でなければ 2025年12月19日 14:30） */
export function formatDateTime(iso: string, now: Date = new Date()): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const time = `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
  return `${formatDate(iso, { withYear: now.getFullYear() !== d.getFullYear() })} ${time}`;
}

/** 2026年4月 */
export function formatMonth(value: string): string {
  const d = parseDateLike(value);
  return d ? `${d.getFullYear()}年${d.getMonth() + 1}月` : '';
}

/** "YYYY-MM-DD" はローカル日付として解釈する（UTC 解釈で1日ずれるのを防ぐ） */
export function parseDateLike(value: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  const d = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** 今日の日付（ローカル）を "YYYY-MM-DD" で */
export function todayISODate(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** 投稿から何日たったか */
export function daysSince(iso: string, now: Date = new Date()): number {
  return Math.floor((now.getTime() - new Date(iso).getTime()) / (24 * 60 * 60 * 1000));
}

export function formatCount(n: number): string {
  if (n >= 10000) return `${(n / 10000).toFixed(1).replace(/\.0$/, '')}万`;
  return String(n);
}
