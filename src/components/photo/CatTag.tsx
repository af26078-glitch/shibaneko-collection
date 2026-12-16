import { Cat, CircleHelp } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { CatSummary } from '../../lib/api';
import styles from './CatTag.module.css';

/** 写真に写っている猫の名前。未分類のときは「未分類」 */
export function CatTag({ cat, link = false, size = 'sm' }: { cat: CatSummary | null; link?: boolean; size?: 'sm' | 'md' }) {
  const className = [styles.tag, styles[size], !cat && styles.unknown].filter(Boolean).join(' ');
  const content = (
    <>
      {cat ? <Cat size={size === 'sm' ? 12 : 14} aria-hidden /> : <CircleHelp size={size === 'sm' ? 12 : 14} aria-hidden />}
      <span>{cat ? cat.name : '未分類'}</span>
    </>
  );
  if (link && cat) {
    return (
      <Link to={`/cats/${cat.id}`} className={className}>
        {content}
      </Link>
    );
  }
  return <span className={className}>{content}</span>;
}
