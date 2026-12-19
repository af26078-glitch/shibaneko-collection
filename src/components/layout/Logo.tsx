import { Link } from 'react-router-dom';
import styles from './Logo.module.css';

/** アプリのアイコン（ホーム画面のアイコンと同じ画像。public/icons） */
export function LogoMark({ size = 44 }: { size?: number }) {
  return <img className={styles.mark} src={`${import.meta.env.BASE_URL}icons/icon-192.png`} width={size} height={size} alt="" />;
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
