import { useId } from 'react';
import type { InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from 'react';
import styles from './TextField.module.css';

interface Base {
  label: string;
  hint?: ReactNode;
  error?: string | null;
  /** 文字数カウンターの上限 */
  maxCount?: number;
  optional?: boolean;
}

type InputProps = Base & InputHTMLAttributes<HTMLInputElement> & { multiline?: false };
type AreaProps = Base & TextareaHTMLAttributes<HTMLTextAreaElement> & { multiline: true };

export function TextField(props: InputProps | AreaProps) {
  const id = useId();
  const { label, hint, error, maxCount, optional, multiline, ...rest } = props;
  const value = typeof rest.value === 'string' ? rest.value : '';
  const count = [...value].length;
  const describedBy = [hint && `${id}-hint`, error && `${id}-err`].filter(Boolean).join(' ') || undefined;
  const control = [styles.control, multiline && styles.textarea, error && styles.invalid].filter(Boolean).join(' ');

  return (
    <div className={styles.field}>
      <div className={styles.labelRow}>
        <label htmlFor={id} className={styles.label}>
          {label}
          {optional && <span className={styles.optional}>任意</span>}
        </label>
        {maxCount !== undefined && (
          <span className={[styles.counter, count > maxCount && styles.over].filter(Boolean).join(' ')}>
            {count} / {maxCount}
          </span>
        )}
      </div>
      {multiline ? (
        <textarea
          id={id}
          className={control}
          aria-invalid={!!error || undefined}
          aria-describedby={describedBy}
          {...(rest as TextareaHTMLAttributes<HTMLTextAreaElement>)}
        />
      ) : (
        <input
          id={id}
          className={control}
          aria-invalid={!!error || undefined}
          aria-describedby={describedBy}
          {...(rest as InputHTMLAttributes<HTMLInputElement>)}
        />
      )}
      {hint && !error && (
        <p id={`${id}-hint`} className={styles.hint}>
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-err`} className={styles.error} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
