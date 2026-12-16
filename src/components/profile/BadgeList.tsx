import type { Badge, BadgeConditionType, UserBadge } from '../../lib/api';
import { formatDate } from '../../lib/format';
import { Medal } from './Medal';
import styles from './BadgeList.module.css';

/** Figma の「バッジ」画面のように、種類ごとに段を分けて並べる */
const GROUPS: { title: string; shape: 'rosette' | 'round'; types: BadgeConditionType[] }[] = [
  { title: '参加の称号', shape: 'rosette', types: ['first_post', 'likes_given', 'votes_cast'] },
  { title: 'コンテストの称号', shape: 'round', types: ['contest_entry', 'contest_winner'] },
];

/**
 * 称号の一覧。自分のページでは未獲得の称号も（獲得条件つきで）表示する。
 * 他の人のページでは、獲得済みの称号だけを表示する。
 */
export function BadgeList({ all, acquired, showLocked }: { all: Badge[]; acquired: UserBadge[]; showLocked: boolean }) {
  const got = new Map(acquired.map((b) => [b.badge.id, b.acquiredAt]));

  const groups = GROUPS.map((g) => ({
    ...g,
    badges: all.filter((b) => g.types.includes(b.conditionType) && (showLocked || got.has(b.id))),
  })).filter((g) => g.badges.length > 0);

  if (groups.length === 0) return <p className={styles.none}>まだ称号はありません。</p>;

  return (
    <div className={styles.groups}>
      {groups.map((g) => (
        <section key={g.title} className={styles.group} aria-label={g.title}>
          <h3 className={styles.groupTitle}>{g.title}</h3>
          <ul className={styles.list}>
            {g.badges.map((b) => {
              const at = got.get(b.id);
              return (
                <li key={b.id} className={[styles.badge, !at && styles.locked].filter(Boolean).join(' ')}>
                  <Medal badge={b} earned={!!at} shape={g.shape} />
                  <span className={styles.name}>{b.name}</span>
                  <span className={styles.desc}>{at ? `${formatDate(at)}に獲得` : b.description}</span>
                  <span className="visually-hidden">{at ? '（獲得済み）' : '（未獲得）'}</span>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
