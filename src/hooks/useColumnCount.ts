import { useEffect, useState } from 'react';
import { columnCountForWidth } from '../lib/masonry';

/** 画面幅に応じた Masonry の列数 */
export function useColumnCount(): number {
  const [count, setCount] = useState(() => columnCountForWidth(window.innerWidth));
  useEffect(() => {
    const onResize = () => setCount(columnCountForWidth(window.innerWidth));
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return count;
}
