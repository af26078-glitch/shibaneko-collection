import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import styles from './EmptyState.module.css';

interface Props {
  icon: LucideIcon;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  tone?: 'neutral' | 'error';
  compact?: boolean;
}

export function EmptyState({ icon: Icon, title, description, action, tone = 'neutral', compact }: Props) {
  return (
    <div className={[styles.wrap, compact && styles.compact].filter(Boolean).join(' ')} role={tone === 'error' ? 'alert' : undefined}>
      <span className={[styles.icon, tone === 'error' && styles.error].filter(Boolean).join(' ')}>
        <Icon size={compact ? 20 : 26} strokeWidth={1.8} aria-hidden />
      </span>
      <p className={styles.title}>{title}</p>
      {description && <p className={styles.description}>{description}</p>}
      {action && <div className={styles.action}>{action}</div>}
    </div>
  );
}
