import type { Cat } from '../../lib/api';
import { formatDate } from '../../lib/format';
import styles from './CatInfoList.module.css';

export const NO_INFO = 'まだ情報がありません';

/**
 * 猫のプロフィール項目。情報がない項目は「まだ情報がありません」と表示する。
 * 未確認の情報を推測で埋めない。
 */
export function CatInfoList({ cat, compact = false }: { cat: Cat; compact?: boolean }) {
  const rows: { label: string; value: string | null }[] = [
    { label: '特徴', value: cat.features },
    { label: '性格', value: cat.personality },
    { label: '初めて記録された日', value: cat.firstRecordedOn ? formatDate(cat.firstRecordedOn) : null },
  ];
  return (
    <dl className={[styles.list, compact && styles.compact].filter(Boolean).join(' ')}>
      {rows.map((r) => (
        <div key={r.label} className={styles.row}>
          <dt>{r.label}</dt>
          <dd className={r.value ? undefined : styles.empty}>{r.value ?? NO_INFO}</dd>
        </div>
      ))}
    </dl>
  );
}
