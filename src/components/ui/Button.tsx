import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Spinner } from './Spinner';
import styles from './Button.module.css';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
type Size = 'sm' | 'md' | 'lg';

interface Common {
  variant?: Variant;
  size?: Size;
  block?: boolean;
  icon?: ReactNode;
  children?: ReactNode;
  className?: string;
}

function cls({ variant = 'primary', size = 'md', block, className }: Common, iconOnly: boolean) {
  return [styles.button, styles[variant], styles[size], block && styles.block, iconOnly && styles.iconOnly, className]
    .filter(Boolean)
    .join(' ');
}

export function Button({
  variant,
  size,
  block,
  icon,
  children,
  className,
  loading,
  disabled,
  type = 'button',
  ...rest
}: Common & Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> & { loading?: boolean }) {
  return (
    <button
      type={type}
      className={cls({ variant, size, block, className }, !children)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading ? <Spinner size={16} /> : icon}
      {children && <span>{children}</span>}
    </button>
  );
}

export function LinkButton({
  to,
  variant,
  size,
  block,
  icon,
  children,
  className,
  ...rest
}: Common & { to: string; 'aria-label'?: string }) {
  return (
    <Link to={to} className={cls({ variant, size, block, className }, !children)} {...rest}>
      {icon}
      {children && <span>{children}</span>}
    </Link>
  );
}
