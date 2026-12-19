import firstPost from '../../assets/badges/first-post.webp';
import ribbonBlue from '../../assets/badges/ribbon-blue.svg';
import ribbonGreen from '../../assets/badges/ribbon-green.svg';
import roundFace from '../../assets/badges/round-face.svg';
import roundRibbon from '../../assets/badges/round-ribbon.svg';
import type { BadgeConditionType } from '../../lib/api';
import styles from './Medal.module.css';

/** 自分たちで作ったバッジ（Figma から書き出した画像）。ここにない種類は、絵ができるまで丸いバッジを出す */
const ARTWORK: Partial<Record<BadgeConditionType, string>> = {
  first_post: firstPost,
  likes_given: ribbonGreen,
  votes_cast: ribbonBlue,
};

/**
 * バッジの絵。形や色は描き直さない。まだもらっていなくても同じ色で出す（区別は BadgeList の「まだもらっていません」）。
 * 絵を足す・差し替えるときは、src/assets/badges に画像を入れて ARTWORK に書く。
 */
export function Medal({ type }: { type: BadgeConditionType }) {
  const artwork = ARTWORK[type];
  return (
    <span className={styles.medal} aria-hidden>
      {artwork ? (
        <img className={styles.artwork} src={artwork} alt="" />
      ) : (
        <span className={styles.round}>
          <img className={styles.ribbon} src={roundRibbon} alt="" />
          <img className={styles.face} src={roundFace} alt="" />
        </span>
      )}
    </span>
  );
}
