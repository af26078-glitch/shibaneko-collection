import { LoaderCircle } from 'lucide-react';
import styles from './Spinner.module.css';

export function Spinner({ size = 20, label }: { size?: number; label?: string }) {
  return (
    <span className={styles.wrap} role={label ? 'status' : undefined}>
      <LoaderCircle size={size} className={styles.spin} aria-hidden />
      {label && <span className={styles.label}>{label}</span>}
    </span>
  );
}
