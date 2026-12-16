import { Link } from 'react-router-dom';
import styles from './Logo.module.css';

/** 猫の耳と目をかたどったロゴマーク */
export function LogoMark({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <rect width="64" height="64" rx="16" fill="var(--color-accent)" />
      <path d="M16 46V22l9 7h14l9-7v24a6 6 0 0 1-6 6H22a6 6 0 0 1-6-6Z" fill="#FBF9F6" />
      <circle cx="26" cy="39" r="2.6" fill="var(--color-accent)" />
      <circle cx="38" cy="39" r="2.6" fill="var(--color-accent)" />
    </svg>
  );
}

export function Logo({ showEnglish = true }: { showEnglish?: boolean }) {
  return (
    <Link to="/" className={styles.logo} aria-label="芝猫あつめ ホームへ">
      <LogoMark />
      <span className={styles.text}>
        <span className={styles.ja}>芝猫あつめ</span>
        {showEnglish && <span className={styles.en}>SHIBANEKO COLLECTION</span>}
      </span>
    </Link>
  );
}
