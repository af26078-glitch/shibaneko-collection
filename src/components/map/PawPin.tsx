import old from '../../assets/icons/pin-old.svg';
import oldStep from '../../assets/icons/pin-old-step.svg';
import recent from '../../assets/icons/pin-recent.svg';
import recentStep from '../../assets/icons/pin-recent-step.svg';
import today from '../../assets/icons/pin-today.svg';
import todayStep from '../../assets/icons/pin-today-step.svg';
import { pawRecency, pawSteps } from '../../lib/mapView';
import type { PawRecency } from '../../lib/mapView';
import styles from './PawPin.module.css';

const PAWS: Record<PawRecency, { main: string; step: string }> = {
  today: { main: today, step: todayStep },
  recent: { main: recent, step: recentStep },
  old: { main: old, step: oldStep },
};

/** 足あとピン（Figma の PawPin）。色＝いちばん新しい投稿がいつか、歩数＝写真の多さ、数字＝写真の枚数 */
export function PawPin({ count, latestAt, selected }: { count: number; latestAt: string; selected: boolean }) {
  const paw = PAWS[pawRecency(latestAt)];
  const steps = pawSteps(count);
  return (
    <span className={styles.pin} aria-hidden>
      {steps >= 3 && <img className={`${styles.step} ${styles.far}`} src={paw.step} alt="" draggable={false} />}
      {steps >= 2 && <img className={`${styles.step} ${styles.near}`} src={paw.step} alt="" draggable={false} />}
      <img className={styles.main} src={paw.main} alt="" draggable={false} />
      <span className={[styles.count, selected && styles.selected].filter(Boolean).join(' ')}>{count}</span>
    </span>
  );
}

/** 地図の下の凡例 */
export function PawLegend() {
  return (
    <ul className={styles.legend}>
      {(
        [
          ['today', '今日'],
          ['recent', '1〜3日前'],
          ['old', '4日以上前'],
        ] as const
      ).map(([recency, label]) => (
        <li key={recency}>
          <span className={styles.legendPaw}>
            <img src={PAWS[recency].step} alt="" />
          </span>
          {label}
        </li>
      ))}
      <li>数字＝写真の枚数</li>
    </ul>
  );
}
