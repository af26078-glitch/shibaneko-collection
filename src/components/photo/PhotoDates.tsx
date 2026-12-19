import { Calendar, Upload } from 'lucide-react';
import { formatDate, formatRelativeTime } from '../../lib/format';
import styles from './PhotoDates.module.css';

/**
 * 撮影日と投稿日。過去の写真を新着と見間違えないよう、紹介欄では必ず両方を出す。
 * 撮影日が未入力のときは「撮影日 不明」と表示する。
 */
export function PhotoDates({ takenOn, createdAt, layout = 'inline' }: { takenOn: string | null; createdAt: string; layout?: 'inline' | 'stack' }) {
  if (layout === 'inline') {
    return (
      <p className={styles.line}>
        撮影 {takenOn ? formatDate(takenOn) : '不明'} ・ 投稿{' '}
        <time dateTime={createdAt} title={formatDate(createdAt)}>
          {formatRelativeTime(createdAt)}
        </time>
      </p>
    );
  }
  return (
    <dl className={styles.dates}>
      <div className={styles.item}>
        <dt>
          <Calendar size={12} aria-hidden />
          撮影
        </dt>
        <dd>{takenOn ? formatDate(takenOn) : '不明'}</dd>
      </div>
      <div className={styles.item}>
        <dt>
          <Upload size={12} aria-hidden />
          投稿
        </dt>
        <dd>
          <time dateTime={createdAt} title={formatDate(createdAt)}>
            {formatDate(createdAt)}（{formatRelativeTime(createdAt)}）
          </time>
        </dd>
      </div>
    </dl>
  );
}
