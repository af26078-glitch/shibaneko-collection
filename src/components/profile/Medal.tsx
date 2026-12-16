import { Camera, Flag, Heart, Lock, Megaphone, Trophy } from 'lucide-react';
import type { CSSProperties } from 'react';
import type { Badge } from '../../lib/api';
import styles from './Medal.module.css';

const ICONS = { camera: Camera, heart: Heart, megaphone: Megaphone, flag: Flag, trophy: Trophy };

/** 称号ごとの色（獲得済みのとき） */
const COLORS: Record<Badge['conditionType'], string> = {
  first_post: '#c8742e',
  likes_given: '#d4573f',
  votes_cast: '#5f7f86',
  contest_entry: '#6e7a54',
  contest_winner: '#b88a3b',
};

/** ギザギザの縁（ロゼット）を作る多角形の点 */
function rosettePoints(cx: number, cy: number, outer: number, inner: number, n: number): string {
  const pts: string[] = [];
  for (let i = 0; i < n * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = (Math.PI * i) / n - Math.PI / 2;
    pts.push(`${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`);
  }
  return pts.join(' ');
}

const ROSETTE = rosettePoints(45, 44, 42, 36, 12);

/**
 * Figma の「バッジ」画面を参考にしたメダル。
 * shape="rosette"：ギザギザの縁＋まっすぐなリボン / shape="round"：丸いメダル＋二股のリボン
 * 未獲得はグレーで鍵マークを出す。
 */
export function Medal({ badge, earned, shape }: { badge: Badge; earned: boolean; shape: 'rosette' | 'round' }) {
  const Icon = earned ? ICONS[badge.icon] : Lock;
  const color = earned ? COLORS[badge.conditionType] : '#ddd6cb';
  return (
    <span className={styles.medal} style={{ '--medal': color } as CSSProperties} aria-hidden>
      <svg viewBox="0 0 90 150" className={styles.svg}>
        {shape === 'rosette' ? (
          <>
            <path className={styles.ribbon} d="M23 80h44v68l-22-12-22 12Z" />
            <polygon className={styles.face} points={ROSETTE} />
            <circle className={styles.inner} cx="45" cy="44" r="27" />
          </>
        ) : (
          <>
            <path className={styles.ribbon} d="M30 66 8 138l16-5 9 15 20-70Z" />
            <path className={styles.ribbon} d="M60 66l22 72-16-5-9 15-20-70Z" />
            <circle className={styles.face} cx="45" cy="46" r="40" />
            <circle className={styles.inner} cx="45" cy="46" r="29" />
          </>
        )}
      </svg>
      <span className={[styles.icon, shape === 'round' && styles.iconRound].filter(Boolean).join(' ')}>
        <Icon size={22} strokeWidth={2.2} />
      </span>
    </span>
  );
}
