import { Lock } from 'lucide-react';
import type { Badge, BadgeConditionType, UserBadge } from '../../lib/api';
import { formatDate } from '../../lib/format';
import { Medal } from './Medal';
import styles from './BadgeList.module.css';

/** Figma の「バッジ」画面のように、種類ごとに段を分けて並べる */
const GROUPS: { title: string; types: BadgeConditionType[] }[] = [
  { title: '参加のバッジ', types: ['first_post', 'likes_given', 'votes_cast'] },
  { title: 'コンテストのバッジ', types: ['contest_entry', 'contest_winner'] },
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

  if (groups.length === 0) return <p className={styles.none}>まだバッジはありません。</p>;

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
                  <Medal type={b.conditionType} />
                  <span className={styles.name}>{b.name}</span>
                  <span className={styles.desc}>{at ? `${formatDate(at)}にもらいました` : b.description}</span>
                  {!at && (
                    <span className={styles.notYet}>
                      <Lock size={11} aria-hidden />
                      まだもらっていません
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
