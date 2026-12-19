import { ArrowLeft } from 'lucide-react';
import type { ReactNode } from 'react';
import styles from './PageHeader.module.css';

interface Props {
  title: string;
  /** 戻るボタン（下のタブにない画面だけ） */
  back?: { label: string; onClick: () => void; disabled?: boolean };
  /** 右側のアイコンボタン */
  children?: ReactNode;
}

/** 画面の上のバー。左に画面名、右にアイコンボタン（Figma の AppHeader） */
export function PageHeader({ title, back, children }: Props) {
  return (
    <header className={styles.header}>
      {back && (
        <button type="button" className={`${styles.icon} ${styles.back}`} onClick={back.onClick} disabled={back.disabled} aria-label={back.label}>
          <ArrowLeft size={22} aria-hidden />
        </button>
      )}
      <h1 className={styles.title}>{title}</h1>
      {children}
    </header>
  );
}

/** PageHeader の右側に置くアイコンボタンの見た目（リンクにもボタンにも使う） */
export const headerIconClass = styles.icon;
